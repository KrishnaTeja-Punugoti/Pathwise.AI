"""Pydantic schemas for StudyHeatmap learning performance analytics."""

from pydantic import BaseModel, Field


class AssessmentResultInput(BaseModel):
    id: str | None = None
    assessmentTitle: str
    subjectId: str
    subjectName: str = ""
    topicId: str = ""
    topicName: str = ""
    score: float
    maxScore: float
    accuracy: float
    incorrectQuestionNotes: str = ""
    createdAtIso: str = ""


class TopicMetaInput(BaseModel):
    id: str
    subjectId: str
    subjectName: str = ""
    name: str


class StudyHeatmapRequest(BaseModel):
    results: list[AssessmentResultInput] = Field(default_factory=list)
    topics: list[TopicMetaInput] = Field(default_factory=list)
