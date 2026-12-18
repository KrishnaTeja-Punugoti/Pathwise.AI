"""Health check router."""

from fastapi import APIRouter
from app.core.config import settings
from app.schemas.common import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Verify FastAPI backend status and connected service configuration."""
    return HealthResponse(
        status="ok",
        app=settings.APP_NAME,
        firebase_project=settings.FIREBASE_PROJECT_ID,
        cloudinary_cloud=settings.CLOUDINARY_CLOUD_NAME,
        gemini_configured=bool(settings.GEMINI_API_KEY),
    )
