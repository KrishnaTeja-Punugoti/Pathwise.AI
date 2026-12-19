"""5-minute OTP generation and verification service (Redis-backed when configured)."""

import json
import secrets
import time
from app.core.config import settings

OTP_TTL_SECONDS = 300  # 5 minutes
MAX_ATTEMPTS = 5

_otp_store: dict[str, dict] = {}
_redis_client = None


def _get_redis_client():
    """Return a shared Redis client when RATE_LIMIT_STORAGE_URI uses redis:// or rediss://."""
    global _redis_client
    uri = settings.RATE_LIMIT_STORAGE_URI or ""
    if not uri.startswith(("redis://", "rediss://")):
        return None
    if _redis_client is None:
        import redis

        _redis_client = redis.from_url(uri, decode_responses=True, socket_timeout=5)
    return _redis_client


def _otp_key(email: str) -> str:
    return f"pathwise:otp:{email.strip().lower()}"


def create_otp(email: str, now_ts: float | None = None) -> tuple[str, int]:
    """Generate a new 6-digit OTP valid for 5 minutes, replacing any prior OTP."""
    key = email.strip().lower()
    now = now_ts if now_ts is not None else time.time()
    code = str(secrets.randbelow(900000) + 100000)
    entry = {
        "code": code,
        "expires_at": now + OTP_TTL_SECONDS,
        "attempts": 0,
    }
    client = _get_redis_client()
    if client is not None and now_ts is None:
        client.set(_otp_key(key), json.dumps(entry), ex=OTP_TTL_SECONDS)
    else:
        _otp_store[key] = entry
    return code, OTP_TTL_SECONDS


def verify_otp(email: str, code: str, now_ts: float | None = None) -> tuple[bool, str]:
    """Verify OTP if present, unexpired (<= 5 min), and matching (constant-time)."""
    key = email.strip().lower()
    now = now_ts if now_ts is not None else time.time()
    client = _get_redis_client()
    use_redis = client is not None and now_ts is None

    if use_redis:
        raw = client.get(_otp_key(key))
        entry = json.loads(raw) if raw else None
    else:
        entry = _otp_store.get(key)

    if not entry:
        return False, "No OTP found for this email. Please request a new OTP."

    if now > entry["expires_at"]:
        if use_redis:
            client.delete(_otp_key(key))
        else:
            _otp_store.pop(key, None)
        return False, "OTP has expired (5-minute limit). Please click Resend OTP."

    entry["attempts"] += 1
    if entry["attempts"] > MAX_ATTEMPTS:
        if use_redis:
            client.delete(_otp_key(key))
        else:
            _otp_store.pop(key, None)
        return False, "Too many invalid attempts. Please request a new OTP."

    if not secrets.compare_digest(str(entry["code"]), code.strip()):
        if use_redis:
            ttl = max(1, int(entry["expires_at"] - now))
            client.set(_otp_key(key), json.dumps(entry), ex=ttl)
        return False, "Invalid OTP code. Please check your email and try again."

    if use_redis:
        client.delete(_otp_key(key))
    else:
        _otp_store.pop(key, None)
    return True, "OTP verified successfully."
