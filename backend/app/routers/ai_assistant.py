"""AI Learning Assistant REST API router."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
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
def chat_with_assistant(
    payload: ChatRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    return generate_chat_reply(payload)


@router.post("/chat-with-file")
async def chat_with_uploaded_file(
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
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Attached file must be 15 MB or smaller.",
            )
        filename = file.filename or "attachment"

    return generate_multimodal_chat_reply(
        message=message,
        language=language,
        subjectName=subjectName,
        topicName=topicName,
        file_bytes=file_bytes,
        mime_type="image/jpeg" if mime_type == "image/jpg" else mime_type,
        filename=filename,
    )


@router.post("/summarize")
def summarize_material(
    payload: SummarizeRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    return summarize_document(payload)


@router.post("/questions")
def create_practice_questions(
    payload: GenerateQuestionsRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    return generate_practice_questions(payload)


@router.post("/evaluate")
def evaluate_answers(
    payload: EvaluateRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    return evaluate_practice_answers(payload)
