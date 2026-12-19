"""Safe, idempotent migration script for legacy public Cloudinary PDFs -> private storage.

Usage:
  python scripts/migrate_public_pdfs.py --audit
  python scripts/migrate_public_pdfs.py --cleanup-test-artifacts
  python scripts/migrate_public_pdfs.py --migrate
"""

import argparse
import os
import sys
import time
from pathlib import Path

import cloudinary
import cloudinary.api
import cloudinary.uploader
import cloudinary.utils
import httpx
from firebase_admin import firestore

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings
from app.core.firebase_admin import init_firebase_admin

TEST_FOLDER_PREFIXES = ("pathwise/diag/", "pathwise/test/", "pathwise/qa_privacy_probe/")


def _configure_cloudinary() -> None:
    if not (settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
        raise RuntimeError("Cloudinary credentials are not configured in backend/.env")
    cloudinary.config(
        cloud_name=settings.CLOUDINARY_CLOUD_NAME,
        api_key=settings.CLOUDINARY_API_KEY,
        api_secret=settings.CLOUDINARY_API_SECRET,
        secure=True,
    )


def _list_legacy_public_pdfs() -> list[dict]:
    resources: list[dict] = []
    next_cursor = None
    while True:
        kwargs = {
            "resource_type": "raw",
            "type": "upload",
            "prefix": "pathwise/",
            "max_results": 100,
        }
        if next_cursor:
            kwargs["next_cursor"] = next_cursor
        res = cloudinary.api.resources(**kwargs)
        resources.extend(res.get("resources", []))
        next_cursor = res.get("next_cursor")
        if not next_cursor:
            break
    return resources


def _is_qa_test_artifact(resource: dict) -> bool:
    pid = resource.get("public_id", "")
    size_bytes = int(resource.get("bytes") or 0)
    if any(pid.startswith(prefix) for prefix in TEST_FOLDER_PREFIXES):
        return True
    if size_bytes <= 100 and ("/qa_" in pid or pid.endswith(".pdf")):
        return True
    return False


def _get_firestore_client():
    cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if not (cred_path and os.path.exists(cred_path)):
        return None
    init_firebase_admin()
    return firestore.client()


def _private_exists(public_id: str) -> bool:
    try:
        cloudinary.api.resource(public_id, resource_type="raw", type="private")
        return True
    except Exception:
        return False


def audit_legacy_pdfs() -> dict:
    _configure_cloudinary()
    resources = _list_legacy_public_pdfs()
    db = _get_firestore_client()

    mapping = []
    for r in resources:
        pid = r.get("public_id", "")
        parts = pid.split("/")
        uid = parts[1] if len(parts) >= 2 else "unknown"
        is_test = _is_qa_test_artifact(r)

        fs_doc_id = "UNKNOWN (GOOGLE_APPLICATION_CREDENTIALS not configured)"
        if db is not None:
            docs = list(
                db.collection("uploaded_materials")
                .where("cloudinaryPublicId", "==", pid)
                .limit(1)
                .stream()
            )
            fs_doc_id = docs[0].id if docs else "NO_FIRESTORE_DOC"

        mapping.append(
            {
                "public_id": pid,
                "owner_uid": uid,
                "bytes": r.get("bytes"),
                "classification": "qa_test_artifact" if is_test else "student_pdf",
                "firestore_doc_id": fs_doc_id,
                "private_already_exists": _private_exists(pid),
            }
        )

    print(f"AUDIT_TOTAL_PUBLIC={len(mapping)} FIRESTORE_ADMIN={'YES' if db else 'NO'}")
    for idx, item in enumerate(mapping, 1):
        print(
            f"{idx:02d} | {item['classification']} | uid={item['owner_uid']} | "
            f"bytes={item['bytes']} | fs_doc={item['firestore_doc_id']} | "
            f"private_exists={item['private_already_exists']} | id={item['public_id']}"
        )
    return {"total": len(mapping), "items": mapping, "firestore_admin": bool(db)}


def cleanup_test_artifacts() -> dict:
    _configure_cloudinary()
    resources = _list_legacy_public_pdfs()
    deleted = 0
    skipped = 0
    for r in resources:
        pid = r.get("public_id", "")
        if _is_qa_test_artifact(r):
            res = cloudinary.uploader.destroy(pid, resource_type="raw", type="upload")
            if res.get("result") == "ok":
                deleted += 1
            else:
                skipped += 1
        else:
            skipped += 1
    print(f"TEST_ARTIFACT_CLEANUP deleted={deleted} skipped={skipped}")
    return {"deleted": deleted, "skipped": skipped}


def migrate_student_pdfs() -> dict:
    _configure_cloudinary()
    db = _get_firestore_client()
    if db is None:
        print(
            "MIGRATION_ABORTED: GOOGLE_APPLICATION_CREDENTIALS is required to verify and "
            "update Firestore uploaded_materials records before deleting old public PDFs."
        )
        return {"migrated": 0, "failed": 0, "skipped": 0, "blocked": True}

    resources = _list_legacy_public_pdfs()
    migrated = 0
    failed = 0
    skipped = 0

    for r in resources:
        pid = r.get("public_id", "")
        if _is_qa_test_artifact(r):
            skipped += 1
            continue

        try:
            docs = list(
                db.collection("uploaded_materials")
                .where("cloudinaryPublicId", "==", pid)
                .limit(1)
                .stream()
            )
            if not docs:
                print(f"SKIP_NO_FIRESTORE_DOC public_id={pid}")
                skipped += 1
                continue

            doc_ref = docs[0].reference
            if not _private_exists(pid):
                src_url = r.get("secure_url")
                resp = httpx.get(src_url, timeout=30.0)
                resp.raise_for_status()
                cloudinary.uploader.upload(
                    resp.content,
                    resource_type="raw",
                    type="private",
                    public_id=pid,
                    overwrite=False,
                )

            signed_url = cloudinary.utils.private_download_url(
                pid,
                "pdf",
                resource_type="raw",
                type="private",
                expires_at=int(time.time()) + 120,
            )
            verify_resp = httpx.get(signed_url, timeout=20.0)
            if verify_resp.status_code != 200:
                raise RuntimeError(f"Private verification failed: HTTP {verify_resp.status_code}")

            private_ref_url = (
                f"https://res.cloudinary.com/{settings.CLOUDINARY_CLOUD_NAME}/raw/private/{pid}"
            )
            doc_ref.update(
                {
                    "secureUrl": private_ref_url,
                    "updatedAt": firestore.SERVER_TIMESTAMP,
                }
            )

            del_res = cloudinary.uploader.destroy(
                pid, resource_type="raw", type="upload", invalidate=True
            )
            if del_res.get("result") != "ok":
                raise RuntimeError(f"Old public delete failed: {del_res}")

            migrated += 1
            print(f"MIGRATED_OK public_id={pid} doc_id={docs[0].id}")
        except Exception as exc:
            failed += 1
            print(f"MIGRATE_FAILED public_id={pid} err={type(exc).__name__}: {exc}")

    print(f"MIGRATION_SUMMARY migrated={migrated} failed={failed} skipped={skipped}")
    return {"migrated": migrated, "failed": failed, "skipped": skipped, "blocked": False}


def main() -> None:
    parser = argparse.ArgumentParser(description="Migrate legacy public Cloudinary PDFs to private.")
    parser.add_argument("--audit", action="store_true", help="List legacy public PDFs without modifying.")
    parser.add_argument("--cleanup-test-artifacts", action="store_true", help="Remove QA test PDFs.")
    parser.add_argument("--migrate", action="store_true", help="Migrate student PDFs to private storage.")
    args = parser.parse_args()

    if args.cleanup_test_artifacts:
        cleanup_test_artifacts()
    elif args.migrate:
        migrate_student_pdfs()
    else:
        audit_legacy_pdfs()


if __name__ == "__main__":
    main()
