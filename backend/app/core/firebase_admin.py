"""Firebase Admin SDK initialization and cryptographic ID token verification."""

import os
import firebase_admin
from firebase_admin import auth, credentials, firestore
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from app.core.config import settings

_app = None
_http_request = google_requests.Request()


def _has_service_account() -> bool:
    cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    return bool(cred_path and os.path.exists(cred_path))


def init_firebase_admin():
    """Initialize Firebase Admin once when service account credentials exist."""
    global _app
    if _app is not None:
        return _app

    if firebase_admin._apps:
        _app = firebase_admin.get_app()
        return _app

    if _has_service_account():
        cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
        cred = credentials.Certificate(cred_path)
        _app = firebase_admin.initialize_app(
            cred, {"projectId": settings.FIREBASE_PROJECT_ID}
        )
    else:
        _app = firebase_admin.initialize_app(
            options={"projectId": settings.FIREBASE_PROJECT_ID}
        )
    return _app


def verify_firebase_token(id_token: str) -> dict:
    """Verify a Firebase ID token using Admin SDK or Google's public Firebase certs."""
    if _has_service_account():
        init_firebase_admin()
        return auth.verify_id_token(id_token, clock_skew_seconds=10)

    claims = google_id_token.verify_firebase_token(
        id_token,
        _http_request,
        audience=settings.FIREBASE_PROJECT_ID,
        clock_skew_in_seconds=10,
    )
    if "uid" not in claims and "sub" in claims:
        claims["uid"] = claims["sub"]
    return claims


def get_firestore_admin_client():
    """Return a Firestore Admin client when service account credentials are configured."""
    if not _has_service_account():
        return None
    init_firebase_admin()
    return firestore.client()
