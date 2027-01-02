import hashlib
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import MentorInput, RunCodeInput
from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit
from app.core.security import current_user_id
from app.db.models import MentorConversation, UserActivity
from app.db.session import get_session
from app.services.mentor import ask_mentor, has_explicit_connection
from app.services.retrieval import index_chunks, retrieve_context

router = APIRouter(prefix="/mentor", tags=["mentor"])
_MAX_MENTOR_INPUT_BYTES = 600_000


@router.get("/history")
async def mentor_history(
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    """Returns previous chat messages with the AI mentor."""
    conversation = await session.scalar(
        select(MentorConversation)
        .where(MentorConversation.user_id == user_id)
        .order_by(MentorConversation.updated_at.desc())
        .limit(1)
    )
    return {"messages": conversation.messages if conversation else []}


async def _mentor_payload(request: Request) -> MentorInput:
    # Default FastAPI body-validation diagnostics may include the rejected
    # credential or learner text. Parse locally and return only a fixed error.
    try:
        raw = bytearray()
        async for chunk in request.stream():
            if len(raw) + len(chunk) > _MAX_MENTOR_INPUT_BYTES:
                raise ValueError("too large")
            raw.extend(chunk)
        return MentorInput.model_validate_json(raw)
    except (ValidationError, ValueError):
        raise HTTPException(status_code=422, detail="Некоректний запит наставника.") from None


@router.post(
    "/message",
    openapi_extra={"requestBody": {"required": True, "content": {
        "application/json": {"schema": MentorInput.model_json_schema()}
    }}},
)
async def mentor_message(
    request: Request,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    enforce_rate_limit(f"mentor:{user_id}", maximum=12, window_seconds=60)
    payload = await _mentor_payload(request)
    settings = get_settings()
    async def load_context() -> list[str]:
        return await retrieve_context(
            session,
            f"{payload.message} {payload.node_id or ''}",
            settings.embedding_model,
        )

    # Defer the potentially expensive retrieval until the service accepts
    # the configured endpoint. Only expressly submitted fields and authored
    # retrieval context are sent; never attach completion-derived progress.
    context = load_context if has_explicit_connection(payload) else []
    res = await ask_mentor(payload, context, settings)

    # Persist dialogue into MentorConversation
    conversation = await session.scalar(
        select(MentorConversation)
        .where(MentorConversation.user_id == user_id, MentorConversation.node_id == payload.node_id)
        .order_by(MentorConversation.updated_at.desc())
        .limit(1)
    )
    if not conversation:
        conversation = MentorConversation(
            user_id=user_id,
            node_id=payload.node_id,
            messages=[],
        )
        session.add(conversation)

    now_iso = datetime.now(UTC).isoformat()
    current_msgs = list(conversation.messages or [])
    current_msgs.append({"role": "user", "content": payload.message, "timestamp": now_iso})
    current_msgs.append({
        "role": "assistant",
        "content": res["content"],
        "model": res.get("model", ""),
        "timestamp": now_iso,
    })
    conversation.messages = current_msgs[-50:]

    activity = UserActivity(
        user_id=user_id,
        activity_type="mentor_chat",
        duration_seconds=60,
    )
    session.add(activity)
    await session.commit()

    return res



@router.post("/index")
async def reindex_course(
    user_id: str = Depends(current_user_id), session: AsyncSession = Depends(get_session)
) -> dict:
    enforce_rate_limit(f"index:{user_id}", maximum=2, window_seconds=3600)
    indexed = await index_chunks(session, get_settings().embedding_model)
    return {
        "indexed": indexed,
        "message": "Локальні embeddings оновлено."
        if indexed
        else "Нових фрагментів для індексації немає або модель недоступна.",
    }


@router.post("/run-code")
async def run_code(
    payload: RunCodeInput, user_id: str = Depends(current_user_id), receipt: bool = False,
) -> dict:
    enforce_rate_limit(f"sandbox:{user_id}", maximum=20, window_seconds=60)
    body = payload.model_dump()
    metadata = {}
    if receipt:
        # Bind the returned receipt to the exact input, not to a claim of correctness.
        try:
            metadata = {
                "submitted_code_sha256": hashlib.sha256(body["code"].encode("utf-8")).hexdigest(),
                "submitted_stdin_sha256": hashlib.sha256(body["stdin"].encode("utf-8")).hexdigest(),
            }
        except UnicodeEncodeError:
            raise HTTPException(status_code=422, detail={"code": "invalid_utf8_runner_input"}) from None
    try:
        from app.services.sandbox_transport import sandbox_client

        async with sandbox_client(get_settings(), timeout_seconds=4.0) as client:
            response = await client.post(
                "/run",
                json=body,
                headers={"X-Sandbox-Token": get_settings().sandbox_shared_token},
            )
            result = None
            if response.status_code == 422:
                # The sandbox's own validation rejects syntax or disallowed
                # imports before execution. Do not echo its raw diagnostic.
                rejected = response.json()
                detail = rejected.get("detail") if (
                    isinstance(rejected, dict) and set(rejected) == {"detail"}
                ) else None
                if isinstance(detail, str) and detail.startswith("Синтаксична помилка: "):
                    result = {"status": "error", "stdout": "", "exit_code": None,
                              "stderr": "Код відхилено через синтаксичну помилку. Виконання не почалося."}
                elif detail == "Цей модуль недоступний у навчальному sandbox.":
                    result = {"status": "error", "stdout": "", "exit_code": None,
                              "stderr": "Код не відповідає правилам навчального sandbox. Виконання не почалося."}
            if result is None:
                response.raise_for_status()
                result = response.json()
            # The course UI expects "success"; the isolated runner calls the
            # same successful outcome "ok".
            if result.get("status") == "ok":
                result["status"] = "success"
            if receipt:
                return {**result, **metadata, "runner_response_received": result.get("status") in (
                    "success", "error", "timeout",
                )}
            return result
    except Exception:
        # The API host must never execute learner code, including development
        # and tests. Keep a failed isolated runner distinct from code failure.
        unavailable = {
            "status": "runner_unavailable",
            "stdout": "",
            "stderr": "Sandbox тимчасово недоступний.",
            "exit_code": None,
        }
        if receipt:
            return {**unavailable, **metadata, "runner_response_received": False}
        return unavailable
