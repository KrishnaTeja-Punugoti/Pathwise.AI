"""Protected Cloudinary signed upload & server-side delete router."""

import hashlib
import time
import cloudinary
import cloudinary.api
import cloudinary.utils
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from app.core.config import settings
from app.core.rate_limit import limiter
from app.core.security import get_current_user

router = APIRouter(prefix="/materials", tags=["Study Materials"])
MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024


class SignUploadRequest(BaseModel):
    subjectId: str = "general"
    fileSizeBytes: int | None = Field(default=None, ge=1)


class SignedUrlRequest(BaseModel):
    publicId: str
    expiresInSeconds: int = Field(default=300, ge=30, le=3600)


class DeleteMaterialRequest(BaseModel):
    publicId: str


def _sign_params(params: dict[str, str | int], api_secret: str) -> str:
    sorted_items = sorted((k, str(v)) for k, v in params.items() if v != "")
    to_sign = "&".join(f"{k}={v}" for k, v in sorted_items) + api_secret
    return hashlib.sha1(to_sign.encode("utf-8")).hexdigest()


@router.post("/sign-upload")
@limiter.limit("20/minute")
def sign_cloudinary_upload(
    request: Request,
    response: Response,
    payload: SignUploadRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Generate a short-lived signed upload payload scoped to the student's folder."""
    if payload.fileSizeBytes is not None and payload.fileSizeBytes > MAX_PDF_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="PDF file must be 10 MB or smaller.",
        )

    if not (settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary server credentials are not configured.",
        )

    timestamp = int(time.time())
    safe_subject = "".join(
        ch for ch in payload.subjectId if ch.isalnum() or ch in ("-", "_")
    ) or "general"
    folder = f"pathwise/{current_user['uid']}/{safe_subject}"
    signature = _sign_params(
        {"folder": folder, "timestamp": timestamp, "type": "private"},
        settings.CLOUDINARY_API_SECRET,
    )
    return {
        "cloudName": settings.CLOUDINARY_CLOUD_NAME,
        "apiKey": settings.CLOUDINARY_API_KEY,
        "timestamp": timestamp,
        "folder": folder,
        "type": "private",
        "maxFileSizeBytes": MAX_PDF_SIZE_BYTES,
        "signature": signature,
    }


@router.post("/signed-url")
@limiter.limit("20/minute")
def get_signed_material_url(
    request: Request,
    response: Response,
    payload: SignedUrlRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Generate a short-lived signed download URL after verifying user ownership."""
    if not (settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary server credentials are not configured.",
        )

    expected_prefix = f"pathwise/{current_user['uid']}/"
    if not payload.publicId.startswith(expected_prefix) and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only access your own uploaded files.",
        )

    cloudinary.config(
        cloud_name=settings.CLOUDINARY_CLOUD_NAME,
        api_key=settings.CLOUDINARY_API_KEY,
        api_secret=settings.CLOUDINARY_API_SECRET,
        secure=True,
    )
    expires_at = int(time.time()) + payload.expiresInSeconds
    signed_url = cloudinary.utils.private_download_url(
        payload.publicId,
        "pdf",
        resource_type="raw",
        type="private",
        expires_at=expires_at,
    )
    return {
        "signedUrl": signed_url,
        "expiresAt": expires_at,
        "expiresInSeconds": payload.expiresInSeconds,
    }


@router.post("/delete")
@limiter.limit("20/minute")
def delete_cloudinary_material(
    request: Request,
    response: Response,
    payload: DeleteMaterialRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Delete an uploaded PDF from Cloudinary after verifying user ownership."""
    if not (settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary server credentials are not configured.",
        )

    expected_prefix = f"pathwise/{current_user['uid']}/"
    if not payload.publicId.startswith(expected_prefix) and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own uploaded files.",
        )

    destroy_url = (
        f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/raw/destroy"
    )
    last_resp = None
    for asset_type in ("private", "upload"):
        timestamp = int(time.time())
        params: dict[str, str | int] = {
            "invalidate": "true",
            "public_id": payload.publicId,
            "timestamp": timestamp,
        }
        if asset_type == "private":
            params["type"] = "private"
        signature = _sign_params(params, settings.CLOUDINARY_API_SECRET)
        form = {
            "invalidate": "true",
            "public_id": payload.publicId,
            "timestamp": timestamp,
            "api_key": settings.CLOUDINARY_API_KEY,
            "signature": signature,
        }
        if asset_type == "private":
            form["type"] = "private"
        resp = httpx.post(destroy_url, data=form, timeout=15.0)
        last_resp = resp
        if resp.status_code < 400 and resp.json().get("result") == "ok":
            return {"deleted": True, "cloudinary": resp.json()}

    if last_resp is None or last_resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to delete file from Cloudinary.",
        )
    return {"deleted": True, "cloudinary": last_resp.json()}


@router.post("/delete-account-assets")
@limiter.limit("5/minute")
def delete_all_user_cloudinary_assets(
    request: Request,
    response: Response,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Delete all Cloudinary raw assets under pathwise/{uid}/ for account deletion."""
    if not (settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary server credentials are not configured.",
        )

    cloudinary.config(
        cloud_name=settings.CLOUDINARY_CLOUD_NAME,
        api_key=settings.CLOUDINARY_API_KEY,
        api_secret=settings.CLOUDINARY_API_SECRET,
        secure=True,
    )
    prefix = f"pathwise/{current_user['uid']}/"
    errors: list[str] = []
    for asset_type in ("private", "upload"):
        try:
            cloudinary.api.delete_resources_by_prefix(
                prefix, resource_type="raw", type=asset_type
            )
        except Exception as exc:
            errors.append(f"{asset_type}: {type(exc).__name__}")
    return {"deleted": len(errors) == 0, "prefix": prefix, "errors": errors}
