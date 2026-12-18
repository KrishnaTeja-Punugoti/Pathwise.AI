"""In-memory 5-minute OTP generation and verification service."""

import secrets
import time

OTP_TTL_SECONDS = 300  # 5 minutes
MAX_ATTEMPTS = 5

_otp_store: dict[str, dict] = {}


def create_otp(email: str, now_ts: float | None = None) -> tuple[str, int]:
    """Generate a new 6-digit OTP valid for 5 minutes, replacing any prior OTP."""
    key = email.strip().lower()
    now = now_ts if now_ts is not None else time.time()
    code = str(secrets.randbelow(900000) + 100000)
    _otp_store[key] = {
        "code": code,
        "expires_at": now + OTP_TTL_SECONDS,
        "attempts": 0,
    }
    return code, OTP_TTL_SECONDS


def verify_otp(email: str, code: str, now_ts: float | None = None) -> tuple[bool, str]:
    """Verify OTP if present, unexpired (<= 5 min), and matching."""
    key = email.strip().lower()
    now = now_ts if now_ts is not None else time.time()
    entry = _otp_store.get(key)
    if not entry:
        return False, "No OTP found for this email. Please request a new OTP."

    if now > entry["expires_at"]:
        _otp_store.pop(key, None)
        return False, "OTP has expired (5-minute limit). Please click Resend OTP."

    entry["attempts"] += 1
    if entry["attempts"] > MAX_ATTEMPTS:
        _otp_store.pop(key, None)
        return False, "Too many invalid attempts. Please request a new OTP."

    if entry["code"] != code.strip():
        return False, "Invalid OTP code. Please check your email and try again."

    _otp_store.pop(key, None)
    return True, "OTP verified successfully."
