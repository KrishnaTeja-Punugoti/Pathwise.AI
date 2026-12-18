"""StudySync REST API router."""

from fastapi import APIRouter, Depends, HTTPException, status
from app.core.security import get_current_user
from app.schemas.studysync import (
    AdjustmentRequest,
    GenerateTimetableRequest,
    OverlapCheckRequest,
)
from app.services.studysync_service import (
    find_overlap,
    generate_timetable,
    suggest_adjustments,
)

router = APIRouter(prefix="/study-plans", tags=["StudySync"])


@router.post("/check-overlap")
def check_session_overlap(
    payload: OverlapCheckRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Check whether a candidate study session overlaps any existing session."""
    if payload.endTime <= payload.startTime:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End time must be after start time.",
        )
    conflict = find_overlap(
        payload.existingSessions,
        payload.date,
        payload.startTime,
        payload.endTime,
        payload.excludeSessionId,
    )
    return {
        "hasOverlap": conflict is not None,
        "conflict": conflict.model_dump() if conflict else None,
    }


@router.post("/generate")
def generate_ai_timetable(
    payload: GenerateTimetableRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Generate a personalized non-overlapping study timetable for approval."""
    return generate_timetable(payload)


@router.post("/adjustments")
def get_adjustment_suggestions(
    payload: AdjustmentRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Detect missed sessions and weak topics to propose timetable adjustments."""
    return {"suggestions": suggest_adjustments(payload)}
