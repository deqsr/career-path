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
    context = []
    if has_explicit_connection(payload):
        context = await retrieve_context(
            session,
            f"{payload.message} {payload.node_id or ''}",
            settings.embedding_model,
        )

    # Only explicitly submitted fields and authored retrieval context are sent
    # to the model. Never infer or attach private progress from completion.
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
async def run_code(payload: RunCodeInput, user_id: str = Depends(current_user_id)) -> dict:
    enforce_rate_limit(f"sandbox:{user_id}", maximum=20, window_seconds=60)
    try:
        from app.services.sandbox_transport import sandbox_client

        async with sandbox_client(get_settings(), timeout_seconds=4.0) as client:
            response = await client.post(
                "/run",
                json=payload.model_dump(),
                headers={"X-Sandbox-Token": get_settings().sandbox_shared_token},
            )
            response.raise_for_status()
            result = response.json()
            # The course UI expects "success"; the isolated runner calls the
            # same successful outcome "ok".
            if result.get("status") == "ok":
                result["status"] = "success"
            return result
    except Exception:
        # Course lessons and module tasks used this local runner before the
        # retention workflow existed. Retention code checks have their own
        # isolated path and must never use this fallback.
        if get_settings().environment not in {"development", "test"}:
            return {"status": "runner_unavailable", "stdout": "", "stderr": "Sandbox тимчасово недоступний.", "exit_code": None}
        # Fallback to local controlled execution if sandbox container is not reachable
        import ast
        import os
        import subprocess
        import sys
        import tempfile

        try:
            tree = ast.parse(payload.code)
            blocked_imports = {"ctypes", "multiprocessing", "socket", "subprocess"}
            for node in ast.walk(tree):
                if isinstance(node, (ast.Import, ast.ImportFrom)):
                    modules = [alias.name.split(".")[0] for alias in node.names]
                    if any(module in blocked_imports for module in modules):
                        return {
                            "status": "error",
                            "stdout": "",
                            "stderr": "Цей модуль недоступний у навчальному середовищі.",
                            "exit_code": 1,
                        }
        except SyntaxError as error:
            return {
                "status": "error",
                "stdout": "",
                "stderr": f"Синтаксична помилка: {error.msg} (рядок {error.lineno})",
                "exit_code": 1,
            }

        try:
            with tempfile.TemporaryDirectory(prefix="career-course-run-") as directory:
                proc = subprocess.run(
                    [sys.executable, "-I", "-B", "-c", payload.code],
                    cwd=directory,
                    env={"PYTHONIOENCODING": "utf-8", "PATH": os.environ.get("PATH", "")},
                    input=payload.stdin,
                    capture_output=True,
                    text=True,
                    timeout=5,
                )
            return {
                "status": "success" if proc.returncode == 0 else "error",
                "stdout": proc.stdout[:8000],
                "stderr": proc.stderr[:8000],
                "exit_code": proc.returncode,
            }
        except subprocess.TimeoutExpired:
            return {
                "status": "timeout",
                "stdout": "",
                "stderr": "Час виконання коду перевищено (ліміт: 5 секунд).",
                "exit_code": 124,
            }
        except Exception as exc:
            return {
                "status": "error",
                "stdout": "",
                "stderr": f"Помилка виконання: {exc}",
                "exit_code": 1,
            }
