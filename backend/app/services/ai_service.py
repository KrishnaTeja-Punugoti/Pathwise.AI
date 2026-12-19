"""AI Learning Assistant service powered by Gemini API with PDF + Google/Web fallback."""

import json
from google import genai
from google.genai import types
from app.core.config import settings
from app.schemas.ai_assistant import (
    ChatRequest,
    EvaluateRequest,
    GenerateQuestionsRequest,
    SummarizeRequest,
)

GEMINI_MODEL = "gemini-3.5-flash-lite"

LANG_NAMES = {
    "en": "English",
    "te": "Telugu (use Telugu Unicode script)",
    "hi": "Hindi (use Hindi Devanagari Unicode script)",
}

LANG_PREFIX = {
    "en": "",
    "te": "[తెలుగు ప్రతిస్పందన] ",
    "hi": "[हिन्दी उत्तर] ",
}


def _get_gemini_client():
    if not settings.GEMINI_API_KEY:
        return None
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def _resolve_topic_context(subject_name: str, topic_name: str, subject_topics: list[str]) -> str:
    cleaned_topic = (topic_name or "").strip()
    is_all = cleaned_topic.lower() in ("", "all", "all topics")
    if is_all:
        if subject_topics:
            joined = ", ".join(subject_topics[:15])
            return f"{subject_name or 'Subject'} — All Topics: {joined}"
        return f"{subject_name or 'General Academics'} (All Topics)"
    return f"{subject_name} ({cleaned_topic})" if subject_name else cleaned_topic


def _generate_with_optional_search(client, prompt: str, use_search: bool = False) -> str:
    if use_search:
        try:
            res = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    tools=[types.Tool(google_search=types.GoogleSearch())]
                ),
            )
            if res.text and res.text.strip():
                return res.text.strip()
        except Exception:
            pass

    res = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
    )
    return (res.text or "").strip()


def _format_app_context(app_context: dict | None) -> str:
    if not app_context:
        return ""
    profile = app_context.get("profile") or {}
    subjects = app_context.get("subjects") or []
    topics = app_context.get("topics") or []
    sessions = app_context.get("studySessions") or []
    results = app_context.get("assessmentResults") or []
    materials = app_context.get("materials") or []

    lines = ["=== STUDENT PATHWISE APPLICATION DATA ==="]
    if profile:
        lines.append(
            f"Student: {profile.get('displayName', 'Student')} | Level: {profile.get('educationLevel', '')} | "
            f"Category: {profile.get('category', '')} | Daily Goal: {profile.get('dailyStudyHours', 2)} hrs | "
            f"Goals: {profile.get('learningGoals', '')}"
        )
    if subjects:
        lines.append(
            "Subjects: " + ", ".join(f"{s.get('name')} ({s.get('category', 'Academic')})" for s in subjects[:20])
        )
    if topics:
        lines.append(
            "Topics: " + ", ".join(f"{t.get('name')} [{t.get('knowledgeLevel', 'average')}]" for t in topics[:30])
        )
    if sessions:
        completed = sum(1 for s in sessions if s.get("status") == "completed")
        pending = sum(1 for s in sessions if s.get("status") == "pending")
        recent_sess = "; ".join(
            f"{s.get('date')} {s.get('startTime')}-{s.get('endTime')} {s.get('subjectName')}/{s.get('topicName') or 'General'} ({s.get('status')})"
            for s in sessions[:12]
        )
        lines.append(f"StudySync Sessions (completed={completed}, pending={pending}): {recent_sess}")
    else:
        lines.append("StudySync Sessions: None recorded yet.")

    if results:
        avg_acc = round(sum(float(r.get("accuracy", 0)) for r in results) / len(results), 1)
        res_summary = "; ".join(
            f"{r.get('assessmentTitle')} ({r.get('subjectName')}/{r.get('topicName')}: {r.get('score')}/{r.get('maxScore')} = {r.get('accuracy')}%, missed: {r.get('incorrectQuestionNotes') or 'none'})"
            for r in results[:15]
        )
        lines.append(f"Assessment Results (total={len(results)}, overall_avg={avg_acc}%): {res_summary}")
    else:
        lines.append("Assessment Results: None recorded yet.")

    if materials:
        lines.append("Uploaded PDFs: " + ", ".join(m.get("name", "") for m in materials[:10]))

    return "\n".join(lines)


def generate_chat_reply(req: ChatRequest) -> dict:
    """Answer student questions: use app data for performance/schedule, PDF, and Gemini/Google."""
    client = _get_gemini_client()
    lang_name = LANG_NAMES.get(req.language, "English")
    topic_ctx = _resolve_topic_context(req.subjectName, req.topicName, req.subjectTopics)
    app_data_block = _format_app_context(req.appContext)

    if client is not None:
        try:
            if req.documentName:
                excerpt = req.documentExcerpt.strip()
                if excerpt:
                    prompt = (
                        f"You are Chitti, the PathWise AI learning companion. Respond in {lang_name}.\n"
                        f"Subject/Topic context: {topic_ctx}.\n"
                        f"{app_data_block}\n\n"
                        f"The student selected uploaded PDF '{req.documentName}'.\n"
                        "Instructions:\n"
                        "1. First check the Document Excerpt below. If the answer is in the excerpt, "
                        "start with '[From Uploaded PDF]' and answer using the document.\n"
                        "2. If the Document Excerpt does NOT contain the requested details, start with "
                        "'[From Gemini AI — not found in uploaded PDF]' and explain the topic clearly "
                        "using accurate general/web knowledge with an exam example.\n\n"
                        f"Document Excerpt:\n{excerpt}\n\n"
                        f"Student Question: {req.message}"
                    )
                else:
                    prompt = (
                        f"You are Chitti, the PathWise AI learning companion. Respond in {lang_name}.\n"
                        f"Subject/Topic context: {topic_ctx}.\n"
                        f"{app_data_block}\n\n"
                        f"The student selected uploaded PDF '{req.documentName}', which has no extracted text excerpt yet.\n"
                        "Start with '[From Gemini AI — PDF text not extracted]' and explain the topic clearly "
                        "step-by-step with an exam example.\n\n"
                        f"Student Question: {req.message}"
                    )
                source_type = "pdf_and_ai"
                text = _generate_with_optional_search(client, prompt, use_search=True)
            else:
                prompt = (
                    f"You are Chitti, the PathWise AI learning companion. Respond in {lang_name}.\n"
                    f"Subject/Topic context: {topic_ctx}.\n"
                    f"{app_data_block}\n\n"
                    "Instructions:\n"
                    "1. If the student asks about their performance, scores, progress, weak/strong topics, "
                    "study schedule, or uploaded materials, analyze the STUDENT PATHWISE APPLICATION DATA above "
                    "and provide a clear, accurate summarization with specific numbers and actionable recommendations. "
                    "Never invent scores or sessions that are not in the data.\n"
                    "2. If the student asks about any academic/technical concept or exam question, explain it "
                    "step-by-step using Gemini/Google knowledge with practical examples.\n\n"
                    f"Student Question: {req.message}"
                )
                source_type = "gemini_ai"
                text = _generate_with_optional_search(client, prompt, use_search=False)

            if text:
                return {
                    "sourceType": source_type,
                    "isMockAi": False,
                    "reply": text,
                }
        except Exception as exc:
            fallback_note = f"(Gemini API fallback: {type(exc).__name__})\n"
        else:
            fallback_note = ""
    else:
        fallback_note = ""

    prefix = LANG_PREFIX.get(req.language, "")
    return {
        "sourceType": "mock_ai_explanation",
        "isMockAi": True,
        "reply": (
            f"{prefix}{fallback_note}[Mock AI Tutor]\n"
            f"Topic Context: {topic_ctx}\n"
            f"1. Core Idea: Break '{req.message[:80]}' into foundational definitions.\n"
            "2. Step-by-Step: Identify inputs, apply the core rule, and check edge cases."
        ),
    }


def generate_multimodal_chat_reply(
    message: str,
    language: str,
    subject_name: str,
    topic_name: str,
    file_bytes: bytes | None,
    mime_type: str,
    filename: str,
) -> dict:
    """Analyze an uploaded PDF or image with Gemini and answer + suggest next steps."""
    client = _get_gemini_client()
    lang_name = LANG_NAMES.get(language, "English")
    topic_ctx = f"{subject_name} ({topic_name})" if topic_name else (subject_name or "General Study")

    if client is not None and file_bytes:
        try:
            prompt = (
                f"You are PathWise AI, a helpful academic tutor. Respond in {lang_name}.\n"
                f"Context: {topic_ctx}.\n"
                f"The student attached the file '{filename}' ({mime_type}).\n"
                "Instructions:\n"
                "1. Carefully read/analyze the attached PDF or image.\n"
                "2. Answer the student's question directly based on the uploaded file.\n"
                "3. If a detail is not in the file, clearly say so and supplement with accurate explanations.\n"
                "4. End with 2-3 practical study/exam suggestions based on this material.\n\n"
                f"Student Question: {message}"
            )
            file_part = types.Part.from_bytes(data=file_bytes, mime_type=mime_type)
            res = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=[file_part, prompt],
            )
            text = (res.text or "").strip()
            if text:
                return {
                    "sourceType": "multimodal_file_ai",
                    "isMockAi": False,
                    "reply": text,
                }
        except Exception as exc:
            return {
                "sourceType": "multimodal_fallback",
                "isMockAi": True,
                "reply": f"Could not analyze '{filename}' with Gemini ({type(exc).__name__}). Please try a smaller PDF/image or ask a text question.",
            }

    return generate_chat_reply(
        ChatRequest(
            message=message,
            language=language if language in ("en", "te", "hi") else "en",
            subjectName=subject_name,
            topicName=topic_name,
        )
    )


def summarize_document(req: SummarizeRequest) -> dict:
    """Summarize uploaded PDF notes using Gemini API with extractive fallback."""
    excerpt = req.documentExcerpt.strip()
    if not excerpt:
        return {
            "isMockAi": False,
            "summary": (
                f"No text excerpt is attached for '{req.documentName}'. "
                "Add notes text in Study Materials to generate a summary."
            ),
        }

    client = _get_gemini_client()
    if client is not None:
        try:
            lang_name = LANG_NAMES.get(req.language, "English")
            prompt = (
                f"Summarize the following study material '{req.documentName}' in {lang_name} "
                "using 4-6 clear bullet points strictly based on the text provided:\n\n"
                f"{excerpt}"
            )
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
            )
            text = (response.text or "").strip()
            if text:
                return {"isMockAi": False, "summary": text}
        except Exception:
            pass

    prefix = LANG_PREFIX.get(req.language, "")
    sentences = [
        s.strip() for s in excerpt.replace("\n", " ").split(".") if len(s.strip()) > 15
    ]
    bullets = sentences[:5] if sentences else [excerpt[:300]]
    return {
        "isMockAi": True,
        "summary": f"{prefix}Summary of '{req.documentName}':\n"
        + "\n".join(f"• {b}." for b in bullets),
    }


def generate_practice_questions(req: GenerateQuestionsRequest) -> dict:
    """Generate MCQ and descriptive practice questions using Gemini API."""
    client = _get_gemini_client()
    topic_ctx = _resolve_topic_context(req.subjectName, req.topicName, req.subjectTopics)
    basis = req.documentName or topic_ctx
    lang_name = LANG_NAMES.get(req.language, "English")

    if client is not None:
        try:
            source_text = (
                f"Prioritize this document excerpt, and cover {topic_ctx} if needed:\n{req.documentExcerpt}\n"
                if req.documentExcerpt.strip()
                else f"Subject & Topics: {topic_ctx}."
            )
            prompt = (
                f"Generate exactly {req.count} exam practice questions (type: {req.questionType}) for {basis}.\n"
                f"Language requirement: Write ALL questions, options, correctAnswer, and explanation strictly in {lang_name} ONLY. "
                "Do NOT use Urdu, Persian, Arabic, or any other unrequested language.\n"
                f"{source_text}\n"
                "Cover all listed topics thoroughly and evenly to prepare the student for an exam.\n"
                "Return ONLY a JSON array of exactly "
                f"{req.count} objects, each with keys: "
                "id (e.g. 'q_1'), type ('mcq' or 'descriptive'), prompt (string), "
                "options (array of 4 strings for mcq, empty array [] for descriptive), "
                "correctAnswer (exact matching option string for mcq, or key expected points for descriptive), "
                "explanation (short explanation string)."
            )
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    max_output_tokens=8192,
                ),
            )
            parsed = json.loads(response.text or "[]")
            if isinstance(parsed, list) and len(parsed) > 0:
                return {
                    "isMockAi": False,
                    "note": "Generated by Gemini API.",
                    "questions": parsed[: req.count],
                }
        except Exception:
            pass

    questions = []
    excerpt_sentences = [
        s.strip()
        for s in req.documentExcerpt.replace("\n", " ").split(".")
        if len(s.strip()) > 20
    ]
    for i in range(req.count):
        q_type = (
            "mcq"
            if req.questionType == "mcq"
            or (req.questionType == "mixed" and i % 2 == 0)
            else "descriptive"
        )
        context_hint = (
            excerpt_sentences[i % len(excerpt_sentences)]
            if excerpt_sentences
            else f"Key principle #{i + 1} of {basis}"
        )
        if q_type == "mcq":
            questions.append(
                {
                    "id": f"q_{i + 1}",
                    "type": "mcq",
                    "prompt": f"[{basis}] Which statement best aligns with: \"{context_hint[:110]}\"?",
                    "options": [
                        "Applies the core concept accurately",
                        "Ignores boundary conditions",
                        "Reverses cause and effect",
                        "None of the above",
                    ],
                    "correctAnswer": "Applies the core concept accurately",
                    "explanation": f"Based on {basis}, applying the core concept with boundary checks is essential.",
                }
            )
        else:
            questions.append(
                {
                    "id": f"q_{i + 1}",
                    "type": "descriptive",
                    "prompt": f"[{basis}] Explain in your own words: {context_hint[:120]}",
                    "options": [],
                    "correctAnswer": "concept",
                    "explanation": "A strong descriptive answer defines the core concept and includes a brief example.",
                }
            )

    return {
        "isMockAi": True,
        "note": "Practice questions generated via fallback placeholder.",
        "questions": questions,
    }


def evaluate_practice_answers(req: EvaluateRequest) -> dict:
    """Evaluate MCQ deterministically and descriptive answers with Gemini when available."""
    client = _get_gemini_client()
    total = len(req.questions)
    correct_count = 0
    feedback = []

    for q in req.questions:
        student_ans = (req.answers.get(q.id) or "").strip()
        explanation = q.explanation

        if q.type == "mcq":
            is_correct = student_ans == q.correctAnswer
        else:
            is_correct = len(student_ans) >= 15
            if client is not None and student_ans:
                try:
                    prompt = (
                        f"Question: {q.prompt}\n"
                        f"Expected Key Points: {q.correctAnswer}\n"
                        f"Student Answer: {student_ans}\n"
                        "Reply ONLY as JSON with keys: isCorrect (boolean) and explanation (1-2 sentence constructive feedback)."
                    )
                    res = client.models.generate_content(
                        model=GEMINI_MODEL,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            response_mime_type="application/json"
                        ),
                    )
                    parsed = json.loads(res.text or "{}")
                    if "isCorrect" in parsed:
                        is_correct = bool(parsed["isCorrect"])
                    if parsed.get("explanation"):
                        explanation = str(parsed["explanation"])
                except Exception:
                    pass

        if is_correct:
            correct_count += 1
        feedback.append(
            {
                "questionId": q.id,
                "isCorrect": is_correct,
                "studentAnswer": student_ans or "(No answer)",
                "explanation": explanation,
            }
        )

    accuracy = round((correct_count / total) * 100, 1) if total > 0 else 0.0
    recommendation = (
        "Strong grasp! Move on to advanced practice."
        if accuracy >= 80
        else "Review the missed explanations and schedule a revision session in StudySync."
    )
    return {
        "score": correct_count,
        "maxScore": total,
        "accuracy": accuracy,
        "recommendation": recommendation,
        "feedback": feedback,
    }
