"""Shared response schemas."""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    app: str
    firebase_project: str
    cloudinary_cloud: str
    gemini_configured: bool


class AuthUserResponse(BaseModel):
    uid: str
    email: str
    name: str
    role: str
