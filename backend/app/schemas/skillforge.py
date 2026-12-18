"""Pydantic schemas for SkillForge skill development endpoints."""

from typing import Literal
from pydantic import BaseModel


class SkillRecommendRequest(BaseModel):
    category: Literal["academic", "programming", "technical", "career", "all"] = "all"
    currentLevel: Literal["beginner", "intermediate", "advanced"] = "beginner"
    learningGoals: str = ""
