"""SkillForge REST API router."""

from fastapi import APIRouter, Depends
from app.core.security import get_current_user
from app.schemas.skillforge import SkillRecommendRequest
from app.services.skillforge_service import SKILL_CATALOG, get_skill_recommendations

router = APIRouter(prefix="/skills", tags=["SkillForge"])


@router.get("/catalog")
def list_skill_catalog(current_user: dict = Depends(get_current_user)) -> dict:
    """Return available academic, programming, technical, and career skills."""
    return {"skills": SKILL_CATALOG}


@router.post("/recommend")
def recommend_skills(
    payload: SkillRecommendRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Recommend skill roadmaps, exercises, and mini-projects."""
    return get_skill_recommendations(payload)
