"""FastAPI authentication and role-based authorization dependencies."""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.firebase_admin import get_firestore_admin_client, verify_firebase_token

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict:
    """Validate Bearer Firebase ID token and return authenticated user claims."""
    if creds is None or not creds.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token.",
        )
    try:
        decoded = verify_firebase_token(creds.credentials)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Firebase ID token.",
        ) from exc

    role = decoded.get("role", "student")
    db = get_firestore_admin_client()
    if db is not None:
        user_doc = db.collection("users").document(decoded["uid"]).get()
        if user_doc.exists:
            role = user_doc.to_dict().get("role", role)

    return {
        "uid": decoded["uid"],
        "email": decoded.get("email", ""),
        "name": decoded.get("name", ""),
        "role": role,
    }


def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Restrict access to verified administrators only."""
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required.",
        )
    return current_user
