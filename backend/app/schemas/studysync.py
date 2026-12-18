"""Pydantic schemas for StudySync study planner endpoints."""

from typing import Literal
from pydantic import BaseModel, Field


class SessionSlot(BaseModel):
    id: str | None = None
    date: str
    startTime: str
    endTime: str
    subjectId: str = ""
    subjectName: str = ""
    topicId: str = ""
    topicName: str = ""
    priority: Literal["high", "medium", "low"] = "medium"
    status: Literal["pending", "completed", "missed"] = "pending"


class OverlapCheckRequest(BaseModel):
    date: str
    startTime: str
    endTime: str
    excludeSessionId: str | None = None
    existingSessions: list[SessionSlot] = Field(default_factory=list)


class TopicInput(BaseModel):
    id: str
    subjectId: str
    subjectName: str = ""
    name: str
    knowledgeLevel: Literal["weak", "average", "strong"] = "average"


class GenerateTimetableRequest(BaseModel):
    startDate: str
    days: int = Field(default=7, ge=1, le=14)
    dailyHours: float = Field(default=2.0, ge=0.5, le=16.0)
    sessionDurationMinutes: int = Field(default=60, ge=30, le=180)
    preferredStartHour: int = Field(default=17, ge=6, le=21)
    examDate: str = ""
    learningGoals: str = ""
    selectedSubjectId: str = ""
    selectedSubjectName: str = ""
    subjects: list[dict] = Field(default_factory=list)
    topics: list[TopicInput] = Field(default_factory=list)
    existingSessions: list[SessionSlot] = Field(default_factory=list)


class AdjustmentRequest(BaseModel):
    todayDate: str
    preferredStartHour: int = Field(default=18, ge=6, le=21)
    existingSessions: list[SessionSlot] = Field(default_factory=list)
    topics: list[TopicInput] = Field(default_factory=list)
