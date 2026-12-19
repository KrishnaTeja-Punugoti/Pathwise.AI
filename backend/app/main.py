"""FastAPI application entry point for PathWise AI."""

import json
import logging
import time
import uuid
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.core.config import settings, validate_production_config
from app.core.firebase_admin import init_firebase_admin
from app.core.rate_limit import limiter
from app.routers import (
    ai_assistant,
    analytics,
    auth,
    health,
    materials,
    notifications,
    skillforge,
    studysync,
)

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(message)s",
)
logger = logging.getLogger("pathwise.api")

_prod_check = validate_production_config(settings)
for _warn in _prod_check["warnings"]:
    logger.warning(json.dumps({"event": "config_warning", "detail": _warn}))
for _err in _prod_check["errors"]:
    logger.error(json.dumps({"event": "config_error", "detail": _err}))

if settings.SENTRY_DSN:
    try:
        import sentry_sdk  # type: ignore

        sentry_sdk.init(dsn=settings.SENTRY_DSN, environment=settings.ENVIRONMENT)
    except ImportError:
        logger.warning(json.dumps({"event": "sentry_sdk_not_installed"}))

init_firebase_admin()

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="REST API for PathWise AI Personalized Learning Platform",
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def structured_logging_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    start = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception as exc:
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
        logger.error(
            json.dumps(
                {
                    "event": "http_error",
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "elapsed_ms": elapsed_ms,
                    "error": type(exc).__name__,
                }
            )
        )
        raise
    elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
    response.headers["X-Request-ID"] = request_id
    logger.info(
        json.dumps(
            {
                "event": "http_request",
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "elapsed_ms": elapsed_ms,
            }
        )
    )
    return response


app.include_router(health.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(studysync.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(ai_assistant.router, prefix="/api/v1")
app.include_router(skillforge.router, prefix="/api/v1")
app.include_router(materials.router, prefix="/api/v1")
app.include_router(notifications.router, prefix="/api/v1")


@app.get("/", tags=["Root"])
def read_root() -> dict:
    """Provide API status and useful links at the root endpoint."""
    return {
        "app": settings.APP_NAME,
        "status": "running",
        "health": "/api/v1/health",
        "docs": "/docs",
    }
