"""Protected Cloudinary signed upload & server-side delete router."""

import hashlib
import time
import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from app.core.config import settings
from app.core.security import get_current_user

router = APIRouter(prefix="/materials", tags=["Study Materials"])


class SignUploadRequest(BaseModel):
    subjectId: str = "general"


class DeleteMaterialRequest(BaseModel):
    publicId: str


def _sign_params(params: dict[str, str | int], api_secret: str) -> str:
    sorted_items = sorted((k, str(v)) for k, v in params.items() if v != "")
    to_sign = "&".join(f"{k}={v}" for k, v in sorted_items) + api_secret
    return hashlib.sha1(to_sign.encode("utf-8")).hexdigest()


@router.post("/sign-upload")
def sign_cloudinary_upload(
    payload: SignUploadRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Generate a short-lived signed upload payload scoped to the student's folder."""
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
        {"folder": folder, "timestamp": timestamp},
        settings.CLOUDINARY_API_SECRET,
    )
    return {
        "cloudName": settings.CLOUDINARY_CLOUD_NAME,
        "apiKey": settings.CLOUDINARY_API_KEY,
        "timestamp": timestamp,
        "folder": folder,
        "signature": signature,
    }


@router.post("/delete")
def delete_cloudinary_material(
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

    timestamp = int(time.time())
    signature = _sign_params(
        {"public_id": payload.publicId, "timestamp": timestamp},
        settings.CLOUDINARY_API_SECRET,
    )
    destroy_url = (
        f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/raw/destroy"
    )
    resp = httpx.post(
        destroy_url,
        data={
            "public_id": payload.publicId,
            "timestamp": timestamp,
            "api_key": settings.CLOUDINARY_API_KEY,
            "signature": signature,
        },
        timeout=15.0,
    )
    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to delete file from Cloudinary.",
        )
    return {"deleted": True, "cloudinary": resp.json()}
