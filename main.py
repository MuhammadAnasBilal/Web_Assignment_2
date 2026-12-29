"""AI Prompt & Preference Workspace - FastAPI Backend (Assignment 02)."""

import os
import secrets
import time
from pathlib import Path
from typing import Literal

from fastapi import Cookie, Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
SESSION_COOKIE_NAME = "session_id"
SESSION_TTL_SECONDS = 3600  # 1 hour
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"

app = FastAPI(title="AI Prompt & Preference Workspace", version="1.0.0")

# Explicit origins required when allow_credentials=True (wildcard "*" is forbidden)
ALLOWED_ORIGINS = [
    "http://127.0.0.1:8000",
    "http://localhost:8000",
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "http://127.0.0.1:3000",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)

# In-memory demo user store (passwords verified via secrets.compare_digest)
USERS: dict[str, str] = {
    "anas": "ai-pass-241478",
    "student": "demo123",
}

# In-memory server-side session store: session_id -> session record
SESSIONS: dict[str, dict] = {}


def default_preferences() -> dict:
    return {
        "theme": "light",
        "default_model": "llama-3-70b",
        "temperature": 0.4,
        "recent_prompts": [],
    }


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class PreferencesRequest(BaseModel):
    theme: Literal["light", "dark"]
    default_model: str = Field(min_length=1, max_length=64)
    temperature: float = Field(ge=0.0, le=2.0)
    recent_prompts: list[str] = Field(default_factory=list, max_length=20)


def get_current_user(session_id: str | None = Cookie(default=None)) -> dict:
    """Validate the session_id cookie against the active server-side session store."""
    if not session_id or session_id not in SESSIONS:
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: missing or invalid session",
        )

    session = SESSIONS[session_id]
    if time.time() >= session["expires_at"]:
        del SESSIONS[session_id]
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: session expired",
        )

    return {"session_id": session_id, **session}


@app.get("/")
def serve_index() -> FileResponse:
    return FileResponse(BASE_DIR / "index.html")


@app.get("/app.js")
def serve_app_js() -> FileResponse:
    return FileResponse(BASE_DIR / "app.js", media_type="application/javascript")


@app.post("/login")
def login(payload: LoginRequest, response: Response) -> dict:
    username = payload.username.strip()
    stored_password = USERS.get(username)

    # Constant-time comparison to reduce timing side-channel leaks
    candidate_expected = stored_password if stored_password is not None else "invalid-placeholder"
    password_matches = secrets.compare_digest(payload.password, candidate_expected)

    if stored_password is None or not password_matches:
        raise HTTPException(status_code=401, detail="Invalid username or password")

    # Generate opaque cryptographically secure session ID
    session_id = secrets.token_urlsafe(32)
    now = time.time()
    session_record = {
        "username": username,
        "created_at": now,
        "expires_at": now + SESSION_TTL_SECONDS,
        "preferences": default_preferences(),
    }
    SESSIONS[session_id] = session_record

    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_id,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )

    return {
        "message": "Login successful",
        "username": username,
        "preferences": session_record["preferences"],
    }


@app.get("/profile")
def get_profile(current_user: dict = Depends(get_current_user)) -> dict:
    return {
        "username": current_user["username"],
        "expires_at": int(current_user["expires_at"]),
        "preferences": current_user["preferences"],
    }


@app.post("/preferences")
def save_preferences(
    payload: PreferencesRequest,
    current_user: dict = Depends(get_current_user),
) -> dict:
    session_id = current_user["session_id"]
    cleaned_prompts = [p.strip() for p in payload.recent_prompts if p.strip()][:20]
    updated_prefs = {
        "theme": payload.theme,
        "default_model": payload.default_model.strip(),
        "temperature": round(payload.temperature, 2),
        "recent_prompts": cleaned_prompts,
    }
    SESSIONS[session_id]["preferences"] = updated_prefs

    return {
        "message": "Preferences saved",
        "username": current_user["username"],
        "preferences": updated_prefs,
    }


@app.post("/logout")
def logout(
    response: Response,
    session_id: str | None = Cookie(default=None),
) -> dict:
    if session_id and session_id in SESSIONS:
        del SESSIONS[session_id]

    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"message": "Logged out successfully"}
