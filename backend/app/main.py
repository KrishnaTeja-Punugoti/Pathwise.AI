"""FastAPI application entry point for PathWise AI."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.firebase_admin import init_firebase_admin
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

init_firebase_admin()

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="REST API for PathWise AI Personalized Learning Platform",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
