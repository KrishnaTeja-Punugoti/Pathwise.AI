"""Scheduled email reminder service using Python smtplib and threading.Timer."""

from datetime import datetime
from email.message import EmailMessage
from email.utils import formatdate
import smtplib
import threading
from app.core.config import settings

_scheduled_timers: dict[str, threading.Timer] = {}


def is_smtp_configured() -> bool:
    return bool(settings.SMTP_USER and settings.SMTP_PASS)


def get_reminder_studysync_url() -> str:
    """Build the StudySync link for reminder emails, requiring HTTPS in production."""
    base = settings.FRONTEND_URL.rstrip("/")
    if settings.ENVIRONMENT.lower() == "production" and not base.startswith("https://"):
        raise ValueError("FRONTEND_URL must use https:// in production.")
    return f"{base}/student/studysync"


def _send_smtp_message(msg: EmailMessage) -> None:
    """Deliver an EmailMessage via SMTP_SSL (465) or STARTTLS (587/other)."""
    if settings.SMTP_PORT == 465:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            server.login(settings.SMTP_USER, settings.SMTP_PASS)
            server.send_message(msg)
        return
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
        server.starttls()
        server.login(settings.SMTP_USER, settings.SMTP_PASS)
        server.send_message(msg)


def _sender_address() -> str:
    return (settings.SMTP_FROM or settings.SMTP_USER).strip()


def send_reminder_email(
    to_email: str,
    title: str,
    message: str,
    subject_name: str = "",
    topic_name: str = "",
    scheduled_date: str = "",
    scheduled_time: str = "",
) -> None:
    """Send a study reminder email via SMTP."""
    if not is_smtp_configured() or not to_email:
        return

    sender = _sender_address()
    msg = EmailMessage()
    msg["Subject"] = f"PathWise Study Reminder: {title}"
    msg["From"] = sender
    msg["Reply-To"] = sender
    msg["To"] = to_email
    msg["Date"] = formatdate(localtime=True)
    body = (
        f"Hello,\n\n"
        f"This is your PathWise study reminder:\n"
        f"- Title: {title}\n"
        f"- Subject: {subject_name or 'General Study'}\n"
        f"- Topic: {topic_name or 'All Topics'}\n"
        f"- Scheduled For: {scheduled_date} {scheduled_time}\n\n"
        f"Notes:\n{message}\n\n"
        f"Open PathWise to start your session: {get_reminder_studysync_url()}\n"
    )
    msg.set_content(body)
    _send_smtp_message(msg)


def send_otp_email(to_email: str, otp_code: str) -> None:
    """Send a 5-minute registration OTP verification email via SMTP."""
    if not is_smtp_configured() or not to_email:
        return

    sender = _sender_address()
    msg = EmailMessage()
    msg["Subject"] = "Your PathWise registration code"
    msg["From"] = sender
    msg["Reply-To"] = sender
    msg["To"] = to_email
    msg["Date"] = formatdate(localtime=True)
    msg.set_content(
        f"Hi,\n\n"
        f"Your PathWise registration code is {otp_code}.\n\n"
        f"Please enter this code within 5 minutes to complete your signup.\n"
        f"If the code expires, click Resend OTP on the registration screen.\n\n"
        f"- PathWise\n"
    )
    _send_smtp_message(msg)


def schedule_reminder_email(
    reminder_id: str,
    to_email: str,
    title: str,
    message: str,
    subject_name: str,
    topic_name: str,
    scheduled_date: str,
    scheduled_time: str,
) -> dict:
    """Schedule an email reminder for the specified date and time."""
    if not to_email:
        return {
            "scheduled": False,
            "emailConfigured": is_smtp_configured(),
            "status": "no_recipient_email",
            "detail": "No registered email found for this user.",
        }

    if not is_smtp_configured():
        return {
            "scheduled": False,
            "emailConfigured": False,
            "status": "smtp_not_configured",
            "detail": "In-app reminder saved. Add SMTP_USER and SMTP_PASS in backend/.env to enable email delivery.",
        }

    try:
        target_dt = datetime.strptime(
            f"{scheduled_date} {scheduled_time}", "%Y-%m-%d %H:%M"
        )
        delay_seconds = max(0.0, (target_dt - datetime.now()).total_seconds())
    except ValueError:
        delay_seconds = 0.0

    existing = _scheduled_timers.pop(reminder_id, None)
    if existing:
        existing.cancel()

    timer = threading.Timer(
        delay_seconds,
        send_reminder_email,
        kwargs={
            "to_email": to_email,
            "title": title,
            "message": message,
            "subject_name": subject_name,
            "topic_name": topic_name,
            "scheduled_date": scheduled_date,
            "scheduled_time": scheduled_time,
        },
    )
    timer.daemon = True
    timer.start()
    _scheduled_timers[reminder_id] = timer

    return {
        "scheduled": True,
        "emailConfigured": True,
        "status": "scheduled" if delay_seconds > 0 else "sending_now",
        "delaySeconds": round(delay_seconds, 1),
        "detail": f"Email reminder scheduled for {scheduled_date} {scheduled_time} to {to_email}.",
    }
