"""Pydantic schemas for AI Learning Assistant endpoints."""

from typing import Any, Literal
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    language: Literal["en", "te", "hi"] = "en"
    subjectName: str = ""
    topicName: str = ""
    subjectTopics: list[str] = Field(default_factory=list)
    documentName: str = ""
    documentExcerpt: str = ""
    appContext: dict[str, Any] | None = None


class SummarizeRequest(BaseModel):
    documentName: str
    documentExcerpt: str = ""
    language: Literal["en", "te", "hi"] = "en"


class GenerateQuestionsRequest(BaseModel):
    subjectName: str = "General"
    topicName: str = "Core Concepts"
    subjectTopics: list[str] = Field(default_factory=list)
    documentName: str = ""
    documentExcerpt: str = ""
    questionType: Literal["mcq", "descriptive", "mixed"] = "mixed"
    count: int = Field(default=4, ge=1, le=25)
    language: Literal["en", "te", "hi"] = "en"


class PracticeQuestion(BaseModel):
    id: str
    type: Literal["mcq", "descriptive"]
    prompt: str
    options: list[str] = Field(default_factory=list)
    correctAnswer: str
    explanation: str


class EvaluateRequest(BaseModel):
    questions: list[PracticeQuestion]
    answers: dict[str, str] = Field(default_factory=dict)
