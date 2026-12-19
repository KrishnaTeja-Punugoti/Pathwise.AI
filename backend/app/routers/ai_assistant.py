"""AI Learning Assistant REST API router."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile, status
from app.core.rate_limit import limiter
from app.core.security import get_current_user
from app.schemas.ai_assistant import (
    ChatRequest,
    EvaluateRequest,
    GenerateQuestionsRequest,
    SummarizeRequest,
)
from app.services.ai_service import (
    evaluate_practice_answers,
    generate_chat_reply,
    generate_multimodal_chat_reply,
    generate_practice_questions,
    summarize_document,
)

ALLOWED_FILE_TYPES = {
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "image/gif",
}
MAX_CHAT_FILE_BYTES = 15 * 1024 * 1024

router = APIRouter(prefix="/ai", tags=["AI Learning Assistant"])


@router.post("/chat")
@limiter.limit("30/minute")
def chat_with_assistant(
    request: Request,
    response: Response,
    payload: ChatRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    return generate_chat_reply(payload)


@router.post("/chat-with-file")
@limiter.limit("30/minute")
async def chat_with_uploaded_file(
    request: Request,
    response: Response,
    message: str = Form(...),
    language: str = Form("en"),
    subjectName: str = Form(""),
    topicName: str = Form(""),
    file: UploadFile | None = File(default=None),
    current_user: dict = Depends(get_current_user),
) -> dict:
    file_bytes = None
    mime_type = ""
    filename = ""
    if file is not None:
        mime_type = (file.content_type or "").lower()
        if mime_type not in ALLOWED_FILE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only PDF or image files (PNG, JPG, WEBP, GIF) are supported.",
            )
        file_bytes = await file.read()
        if len(file_bytes) > MAX_CHAT_FILE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Attached file must be 15 MB or smaller.",
            )
        filename = file.filename or "attachment"

    return generate_multimodal_chat_reply(
        message=message,
        language=language,
        subject_name=subjectName,
        topic_name=topicName,
        file_bytes=file_bytes,
        mime_type="image/jpeg" if mime_type == "image/jpg" else mime_type,
        filename=filename,
    )


@router.post("/summarize")
@limiter.limit("30/minute")
def summarize_material(
    request: Request,
    response: Response,
    payload: SummarizeRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    return summarize_document(payload)


@router.post("/questions")
@limiter.limit("30/minute")
def create_practice_questions(
    request: Request,
    response: Response,
    payload: GenerateQuestionsRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    return generate_practice_questions(payload)


@router.post("/evaluate")
@limiter.limit("30/minute")
def evaluate_answers(
    request: Request,
    response: Response,
    payload: EvaluateRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    return evaluate_practice_answers(payload)
