"""Authentication verification and registration OTP router."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from app.core.rate_limit import limiter
from app.core.security import get_current_user, require_admin
from app.schemas.common import AuthUserResponse
from app.services.email_service import is_smtp_configured, send_otp_email
from app.services.otp_service import create_otp, verify_otp

router = APIRouter(prefix="/auth", tags=["Authentication"])


class SendOtpRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)


class VerifyOtpRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    otp: str = Field(min_length=6, max_length=6)


@router.post("/send-otp")
@limiter.limit("5/minute")
def send_registration_otp(request: Request, response: Response, payload: SendOtpRequest) -> dict:
    """Generate and email a 5-minute OTP to verify registration email."""
    if not is_smtp_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SMTP email is not configured in backend/.env (SMTP_USER and SMTP_PASS required to send OTP).",
        )

    code, ttl = create_otp(payload.email)
    try:
        send_otp_email(payload.email.strip(), code)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send OTP email: {type(exc).__name__}",
        ) from exc

    return {
        "sent": True,
        "expiresInSeconds": ttl,
        "detail": f"OTP sent to {payload.email.strip()}. Valid for 5 minutes.",
    }


@router.post("/verify-otp")
@limiter.limit("10/minute")
def verify_registration_otp(request: Request, response: Response, payload: VerifyOtpRequest) -> dict:
    """Verify the submitted 6-digit registration OTP within its 5-minute window."""
    ok, detail = verify_otp(payload.email, payload.otp)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=detail,
        )
    return {"verified": True, "detail": detail}


@router.get("/me", response_model=AuthUserResponse)
def read_current_user(
    current_user: dict = Depends(get_current_user),
) -> AuthUserResponse:
    """Return the authenticated Firebase user's verified identity and role."""
    return AuthUserResponse(**current_user)


@router.get("/admin-check")
def check_admin_access(current_user: dict = Depends(require_admin)) -> dict:
    """Verify backend admin-only authorization."""
    return {"authorized": True, "uid": current_user["uid"], "role": "admin"}
