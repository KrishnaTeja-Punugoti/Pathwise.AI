"""Notifications and scheduled email reminder router."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from app.core.security import get_current_user
from app.services.email_service import schedule_reminder_email

router = APIRouter(prefix="/notifications", tags=["Notifications"])


class ScheduleEmailReminderRequest(BaseModel):
    reminderId: str
    title: str
    message: str
    subjectName: str = ""
    topicName: str = ""
    scheduledDate: str
    scheduledTime: str


@router.post("/schedule-email")
def schedule_email_reminder(
    payload: ScheduleEmailReminderRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    """Schedule a reminder email to the authenticated user's registered email."""
    return schedule_reminder_email(
        reminder_id=payload.reminderId,
        to_email=current_user.get("email", ""),
        title=payload.title,
        message=payload.message,
        subject_name=payload.subjectName,
        topic_name=payload.topicName,
        scheduled_date=payload.scheduledDate,
        scheduled_time=payload.scheduledTime,
    )
