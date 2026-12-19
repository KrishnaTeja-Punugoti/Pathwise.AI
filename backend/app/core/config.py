"""Application configuration loaded from environment variables."""

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Runtime settings for the PathWise FastAPI backend."""

    APP_NAME: str = os.getenv("APP_NAME", "PathWise AI API")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    FIREBASE_PROJECT_ID: str = os.getenv(
        "FIREBASE_PROJECT_ID", "pathwise-ai-learning-2026"
    )
    CORS_ORIGINS: list[str] = [
        origin.strip().rstrip("/")
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip() and origin.strip() != "*"
    ]
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    CLOUDINARY_CLOUD_NAME: str = os.getenv("CLOUDINARY_CLOUD_NAME", "z8jnxf3b")
    CLOUDINARY_API_KEY: str = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET: str = os.getenv("CLOUDINARY_API_SECRET", "")
    SMTP_HOST: str = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "")
    SMTP_PASS: str = os.getenv("SMTP_PASS", "")
    SMTP_FROM: str = os.getenv("SMTP_FROM", "")
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    RATE_LIMIT_STORAGE_URI: str = os.getenv(
        "RATE_LIMIT_STORAGE_URI", os.getenv("REDIS_URL", "memory://")
    )
    TRUSTED_PROXY_IPS: str = os.getenv("TRUSTED_PROXY_IPS", "")
    SENTRY_DSN: str = os.getenv("SENTRY_DSN", "")
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")


def validate_production_config(cfg: Settings | None = None) -> dict[str, list[str]]:
    """Inspect runtime config for production misconfigurations without exposing secrets."""
    s = cfg or settings
    errors: list[str] = []
    warnings: list[str] = []
    if s.ENVIRONMENT.lower() != "production":
        return {"errors": errors, "warnings": warnings}

    if not s.FRONTEND_URL.startswith("https://"):
        errors.append("FRONTEND_URL must use https:// in production.")
    if not s.CORS_ORIGINS:
        errors.append("CORS_ORIGINS must specify at least one HTTPS origin in production.")
    for origin in s.CORS_ORIGINS:
        if "localhost" in origin or "127.0.0.1" in origin:
            errors.append(f"CORS_ORIGINS must not contain local origin in production: {origin}")
        elif not origin.startswith("https://"):
            errors.append(f"CORS_ORIGINS must use https:// in production: {origin}")

    if not s.RATE_LIMIT_STORAGE_URI.startswith(("redis://", "rediss://")):
        warnings.append("RATE_LIMIT_STORAGE_URI is not Redis-backed; multi-worker state will not be shared.")
    if not s.SENTRY_DSN:
        warnings.append("SENTRY_DSN is not configured; remote error monitoring is disabled.")
    if "gmail.com" in s.SMTP_HOST.lower():
        warnings.append("SMTP_HOST uses gmail.com; switch to a transactional relay with SPF/DKIM/DMARC.")
    if not s.SMTP_FROM:
        warnings.append("SMTP_FROM is empty; sender will fall back to SMTP_USER.")
    if not (s.CLOUDINARY_API_KEY and s.CLOUDINARY_API_SECRET):
        errors.append("Cloudinary server credentials are missing in production.")
    if not s.GEMINI_API_KEY:
        warnings.append("GEMINI_API_KEY is missing; AI endpoints will fall back to deterministic mode.")
    return {"errors": errors, "warnings": warnings}


settings = Settings()
