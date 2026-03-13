"""
OpenClaw Gateway proxy and local history routes.
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.core.config import settings
from app.core.security import get_optional_user
from app.services.openclaw_local_history_service import OpenClawLocalHistoryService

GATEWAY_URL = settings.OPENCLAW_GATEWAY_URL
GATEWAY_TOKEN = settings.OPENCLAW_GATEWAY_TOKEN
GATEWAY_AUTH_MODE = settings.OPENCLAW_AUTH_MODE

router = APIRouter(prefix="/openclaw", tags=["OpenClaw"])


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    session_key: str
    message: str


class SessionCreateRequest(BaseModel):
    label: Optional[str] = ""


class SessionResponse(BaseModel):
    key: str
    label: str


class SessionsListResponse(BaseModel):
    sessions: List[SessionResponse]


class HistoryResponse(BaseModel):
    messages: List[ChatMessage]


def get_local_history_service() -> OpenClawLocalHistoryService:
    return OpenClawLocalHistoryService(settings.OPENCLAW_SESSIONS_DIR)


@router.get("/sessions", response_model=SessionsListResponse)
async def list_sessions(
    current_user: Optional[dict] = Depends(get_optional_user)
):
    return SessionsListResponse(sessions=[])


@router.get("/history/{session_key}", response_model=HistoryResponse)
async def get_history(
    session_key: str,
    limit: int = Query(50, ge=1, le=100),
    current_user: Optional[dict] = Depends(get_optional_user)
):
    return HistoryResponse(messages=[])


@router.post("/session", response_model=SessionResponse)
async def create_session(
    request: SessionCreateRequest,
    current_user: Optional[dict] = Depends(get_optional_user)
):
    import time

    key = f"agent:main:webchat-{int(time.time() * 1000)}"
    return SessionResponse(key=key, label=request.label or "新会话")


@router.delete("/session/{session_key}")
async def delete_session(
    session_key: str,
    current_user: Optional[dict] = Depends(get_optional_user)
):
    return {"success": True, "message": "会话已删除"}


@router.post("/chat")
async def chat_stream(request: ChatRequest):
    raise HTTPException(
        status_code=501,
        detail="前端直连 WebSocket 模式，此 API 暂不可用",
    )


@router.get("/config")
async def get_openclaw_config(
    current_user: Optional[dict] = Depends(get_optional_user)
):
    service = get_local_history_service()
    health = service.get_health()
    return {
        "gateway_url": GATEWAY_URL,
        "auth_token": GATEWAY_TOKEN,
        "auth_mode": GATEWAY_AUTH_MODE,
        "has_token": bool(GATEWAY_TOKEN),
        "sessions_dir_configured": health["configured"],
        "sessions_dir_readable": health["readable"],
    }


@router.get("/local-sessions")
async def list_local_sessions(
    current_user: Optional[dict] = Depends(get_optional_user)
):
    service = get_local_history_service()
    try:
        return {"sessions": service.list_sessions()}
    except (FileNotFoundError, NotADirectoryError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/local-sessions/{session_key}/history")
async def get_local_session_history(
    session_key: str,
    limit: int = Query(50, ge=1, le=200),
    current_user: Optional[dict] = Depends(get_optional_user)
):
    service = get_local_history_service()
    try:
        return {"messages": service.get_history(session_key, limit)}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown session key: {session_key}") from exc
    except (FileNotFoundError, NotADirectoryError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
