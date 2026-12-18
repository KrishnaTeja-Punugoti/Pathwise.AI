"""StudyHeatmap analytics REST API router."""

from fastapi import APIRouter, Depends
from app.core.security import get_current_user
from app.schemas.analytics import StudyHeatmapRequest
from app.services.analytics_service import compute_study_heatmap

router = APIRouter(prefix="/analytics", tags=["StudyHeatmap"])


@router.post("/studyheatmap")
def analyze_study_heatmap(
    payload: StudyHeatmapRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Compute subject-wise, topic-wise, and trend analytics from assessment results."""
    return compute_study_heatmap(payload)
