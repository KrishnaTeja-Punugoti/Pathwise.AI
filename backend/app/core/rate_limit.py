"""SlowAPI rate limiter with secure proxy IP handling and configurable storage."""

from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from app.core.config import settings


def get_client_ip(request: Request) -> str:
    """Resolve client IP, trusting X-Forwarded-For only from configured proxy IPs."""
    remote_ip = get_remote_address(request) or "127.0.0.1"
    trusted = {ip.strip() for ip in settings.TRUSTED_PROXY_IPS.split(",") if ip.strip()}
    if trusted and remote_ip in trusted:
        forwarded_for = request.headers.get("X-Forwarded-For", "")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
    return remote_ip


limiter = Limiter(
    key_func=get_client_ip,
    storage_uri=settings.RATE_LIMIT_STORAGE_URI,
    headers_enabled=True,
)
