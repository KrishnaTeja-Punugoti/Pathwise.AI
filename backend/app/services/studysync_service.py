"""Deterministic StudySync timetable generation, overlap check, and adjustment logic."""

from datetime import datetime, timedelta
import json
from google import genai
from app.core.config import settings
from app.schemas.studysync import (
    AdjustmentRequest,
    GenerateTimetableRequest,
    SessionSlot,
    TopicInput,
)

GEMINI_MODEL = "gemini-3.5-flash-lite"

PRIORITY_WEIGHT = {"weak": 3, "average": 2, "strong": 1}
PRIORITY_LABEL = {"weak": "high", "average": "medium", "strong": "low"}


def _to_minutes(hhmm: str) -> int:
    hours, minutes = map(int, hhmm.split(":"))
    return hours * 60 + minutes


def _from_minutes(total_minutes: int) -> str:
    hours = (total_minutes // 60) % 24
    minutes = total_minutes % 60
    return f"{hours:02d}:{minutes:02d}"


def find_overlap(
    existing_sessions: list[SessionSlot],
    date: str,
    start_time: str,
    end_time: str,
    exclude_id: str | None = None,
) -> SessionSlot | None:
    """Return the first existing session that overlaps the candidate slot, or None."""
    cand_start = _to_minutes(start_time)
    cand_end = _to_minutes(end_time)
    if cand_end <= cand_start:
        return None

    for sess in existing_sessions:
        if exclude_id and sess.id == exclude_id:
            continue
        if sess.date != date:
            continue
        sess_start = _to_minutes(sess.startTime)
        sess_end = _to_minutes(sess.endTime)
        if cand_start < sess_end and cand_end > sess_start:
            return sess
    return None


def _build_effective_topics(req: GenerateTimetableRequest) -> list[TopicInput]:
    """Filter topics by selected subject, or synthesize subject-level topics if none exist."""
    sel_id = (req.selectedSubjectId or "").strip()
    if sel_id and sel_id != "all":
        filtered = [t for t in req.topics if t.subjectId == sel_id]
        if filtered:
            return filtered
        subj_name = req.selectedSubjectName or next(
            (s.get("name", "") for s in req.subjects if s.get("id") == sel_id),
            "Selected Subject",
        )
        return [
            TopicInput(
                id=f"{sel_id}-core",
                subjectId=sel_id,
                subjectName=subj_name,
                name=f"{subj_name} Core Concepts & Practice",
                knowledgeLevel="average",
            )
        ]

    if req.topics:
        return req.topics

    return [
        TopicInput(
            id=f"{s.get('id', 'subj')}-core",
            subjectId=s.get("id", "general"),
            subjectName=s.get("name", "General Study"),
            name=f"{s.get('name', 'General Study')} Core Concepts",
            knowledgeLevel="average",
        )
        for s in req.subjects
        if s.get("name")
    ]


def _generate_with_gemini(
    req: GenerateTimetableRequest,
    effective_topics: list[TopicInput],
    occupied: list[SessionSlot],
) -> list[dict] | None:
    """Use Gemini AI to design a personalized, non-overlapping study timetable."""
    if not settings.GEMINI_API_KEY:
        return None

    client = genai.Client(api_key=settings.GEMINI_API_KEY)
    sessions_per_day = max(1, int((req.dailyHours * 60) // req.sessionDurationMinutes))
    subject_scope = (
        req.selectedSubjectName
        if req.selectedSubjectId and req.selectedSubjectId != "all"
        else "All Enrolled Subjects"
    )
    topics_summary = [
        {
            "topicId": t.id,
            "topicName": t.name,
            "subjectId": t.subjectId,
            "subjectName": t.subjectName,
            "knowledgeLevel": t.knowledgeLevel,
        }
        for t in effective_topics
    ]
    occupied_summary = [
        {
            "date": s.date,
            "startTime": s.startTime,
            "endTime": s.endTime,
        }
        for s in occupied[:40]
    ]

    prompt = (
        "You are PathWise AI's study planner. Generate a realistic, non-overlapping study timetable "
        "in strict JSON format ONLY (no markdown fences, no commentary).\n\n"
        f"Subject Scope: {subject_scope}\n"
        f"Start Date: {req.startDate}\n"
        f"Number of Days: {req.days}\n"
        f"Sessions per Day: {sessions_per_day}\n"
        f"Session Duration Minutes: {req.sessionDurationMinutes}\n"
        f"Preferred Start Hour (24h): {req.preferredStartHour}:00\n"
        f"Exam Date: {req.examDate or 'Not specified'}\n"
        f"Learning Goals: {req.learningGoals or 'Build mastery across topics'}\n"
        f"Available Topics (prioritize 'weak' > 'average' > 'strong'): {json.dumps(topics_summary)}\n"
        f"Existing Occupied Slots (DO NOT overlap these): {json.dumps(occupied_summary)}\n\n"
        "Return a JSON object with a single key `sessions` containing an array of objects, each with:\n"
        "- `date` (YYYY-MM-DD)\n"
        "- `startTime` (HH:MM 24-hour)\n"
        "- `endTime` (HH:MM 24-hour)\n"
        "- `subjectId` (exact string from Available Topics)\n"
        "- `subjectName` (exact string from Available Topics)\n"
        "- `topicId` (exact string from Available Topics)\n"
        "- `topicName` (specific sub-topic or exact topicName)\n"
        "- `priority` ('high' for weak, 'medium' for average, 'low' for strong)\n"
    )

    try:
        res = client.models.generate_content(model=GEMINI_MODEL, contents=prompt)
        raw = (res.text or "").strip()
        if raw.startswith("```"):
            raw = raw.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
        parsed = json.loads(raw)
        candidates = parsed.get("sessions", []) if isinstance(parsed, dict) else []
        if not isinstance(candidates, list) or not candidates:
            return None

        validated: list[dict] = []
        local_occupied = list(occupied)
        for item in candidates:
            if not isinstance(item, dict):
                continue
            date_str = str(item.get("date", "")).strip()
            start_str = str(item.get("startTime", "")).strip()
            end_str = str(item.get("endTime", "")).strip()
            try:
                datetime.strptime(date_str, "%Y-%m-%d")
                s_min = _to_minutes(start_str)
                e_min = _to_minutes(end_str)
                if e_min <= s_min:
                    continue
            except Exception:
                continue

            if find_overlap(local_occupied, date_str, start_str, end_str) is not None:
                continue

            priority = str(item.get("priority", "medium")).lower()
            if priority not in ("high", "medium", "low"):
                priority = "medium"

            slot = {
                "date": date_str,
                "startTime": start_str,
                "endTime": end_str,
                "subjectId": str(item.get("subjectId", effective_topics[0].subjectId)),
                "subjectName": str(item.get("subjectName", effective_topics[0].subjectName)),
                "topicId": str(item.get("topicId", effective_topics[0].id)),
                "topicName": str(item.get("topicName", effective_topics[0].name)),
                "priority": priority,
                "status": "pending",
                "source": "ai",
            }
            validated.append(slot)
            local_occupied.append(SessionSlot(**slot))

        return validated or None
    except Exception:
        return None


def generate_timetable(req: GenerateTimetableRequest) -> dict:
    """Generate non-overlapping daily/weekly study sessions via Gemini AI with rule fallback."""
    effective_topics = _build_effective_topics(req)
    if not effective_topics:
        return {
            "mode": "gemini_ai",
            "note": "Add at least one subject or topic first to generate a timetable.",
            "sessions": [],
        }

    occupied = list(req.existingSessions)
    gemini_sessions = _generate_with_gemini(req, effective_topics, occupied)
    if gemini_sessions:
        return {
            "mode": "gemini_ai",
            "note": "Generated by Gemini AI prioritizing your selected subject and weak topics. Review and approve before saving.",
            "sessions": gemini_sessions,
        }

    # Deterministic fallback if Gemini is unavailable
    sorted_topics = sorted(
        effective_topics,
        key=lambda t: PRIORITY_WEIGHT.get(t.knowledgeLevel, 2),
        reverse=True,
    )
    weighted_pool: list[TopicInput] = []
    for topic in sorted_topics:
        repeat = PRIORITY_WEIGHT.get(topic.knowledgeLevel, 2)
        weighted_pool.extend([topic] * repeat)

    sessions_per_day = max(1, int((req.dailyHours * 60) // req.sessionDurationMinutes))
    start_dt = datetime.strptime(req.startDate, "%Y-%m-%d").date()

    generated: list[dict] = []
    pool_idx = 0

    for day_offset in range(req.days):
        day_str = (start_dt + timedelta(days=day_offset)).strftime("%Y-%m-%d")
        cursor_min = req.preferredStartHour * 60
        added_today = 0

        while added_today < sessions_per_day and cursor_min + req.sessionDurationMinutes <= 23 * 60:
            start_hhmm = _from_minutes(cursor_min)
            end_hhmm = _from_minutes(cursor_min + req.sessionDurationMinutes)

            if find_overlap(occupied, day_str, start_hhmm, end_hhmm) is None:
                topic = weighted_pool[pool_idx % len(weighted_pool)]
                pool_idx += 1
                new_slot = {
                    "date": day_str,
                    "startTime": start_hhmm,
                    "endTime": end_hhmm,
                    "subjectId": topic.subjectId,
                    "subjectName": topic.subjectName,
                    "topicId": topic.id,
                    "topicName": topic.name,
                    "priority": PRIORITY_LABEL.get(topic.knowledgeLevel, "medium"),
                    "status": "pending",
                    "source": "ai",
                }
                generated.append(new_slot)
                occupied.append(SessionSlot(**new_slot))
                added_today += 1

            cursor_min += req.sessionDurationMinutes + 15  # 15-min break

    return {
        "mode": "rule_based_ai",
        "note": "Generated using priority rules fallback. Review and approve before saving.",
        "sessions": generated,
    }


def suggest_adjustments(req: AdjustmentRequest) -> list[dict]:
    """Detect missed/incomplete past sessions and unscheduled weak topics."""
    suggestions: list[dict] = []
    today_dt = datetime.strptime(req.todayDate, "%Y-%m-%d").date()
    occupied = list(req.existingSessions)

    def next_free_slot(duration_min: int = 60) -> tuple[str, str, str]:
        for offset in range(1, 8):
            cand_date = (today_dt + timedelta(days=offset)).strftime("%Y-%m-%d")
            cursor = req.preferredStartHour * 60
            while cursor + duration_min <= 22 * 60:
                s = _from_minutes(cursor)
                e = _from_minutes(cursor + duration_min)
                if find_overlap(occupied, cand_date, s, e) is None:
                    occupied.append(
                        SessionSlot(date=cand_date, startTime=s, endTime=e)
                    )
                    return cand_date, s, e
                cursor += duration_min + 15
        return (today_dt + timedelta(days=1)).strftime("%Y-%m-%d"), "19:00", "20:00"

    # 1. Reschedule incomplete past sessions
    for sess in req.existingSessions:
        if sess.status != "completed" and sess.date < req.todayDate and sess.id:
            duration = max(30, _to_minutes(sess.endTime) - _to_minutes(sess.startTime))
            new_date, new_start, new_end = next_free_slot(duration)
            suggestions.append(
                {
                    "type": "reschedule",
                    "sessionId": sess.id,
                    "reason": f"Incomplete session '{sess.topicName or sess.subjectName}' from {sess.date}.",
                    "proposedSession": {
                        "date": new_date,
                        "startTime": new_start,
                        "endTime": new_end,
                        "subjectId": sess.subjectId,
                        "subjectName": sess.subjectName,
                        "topicId": sess.topicId,
                        "topicName": sess.topicName,
                        "priority": "high",
                        "status": "pending",
                        "source": "adjusted",
                    },
                }
            )

    # 2. Recommend revision for weak topics without upcoming pending sessions
    upcoming_topic_ids = {
        s.topicId
        for s in req.existingSessions
        if s.status == "pending" and s.date >= req.todayDate and s.topicId
    }
    for topic in req.topics:
        if topic.knowledgeLevel == "weak" and topic.id not in upcoming_topic_ids:
            new_date, new_start, new_end = next_free_slot(45)
            suggestions.append(
                {
                    "type": "revision",
                    "sessionId": None,
                    "reason": f"Weak topic '{topic.name}' has no upcoming revision scheduled.",
                    "proposedSession": {
                        "date": new_date,
                        "startTime": new_start,
                        "endTime": new_end,
                        "subjectId": topic.subjectId,
                        "subjectName": topic.subjectName,
                        "topicId": topic.id,
                        "topicName": topic.name,
                        "priority": "high",
                        "status": "pending",
                        "source": "adjusted",
                    },
                }
            )

    return suggestions
