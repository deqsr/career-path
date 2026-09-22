import httpx
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import MentorInput, RunCodeInput
from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit
from app.core.security import current_user_id
from app.db.session import get_session
from app.services.mentor import ask_mentor
from app.services.retrieval import index_chunks, retrieve_context

router = APIRouter(prefix="/mentor", tags=["mentor"])


@router.post("/message")
async def mentor_message(
    payload: MentorInput,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    enforce_rate_limit(f"mentor:{user_id}", maximum=12, window_seconds=60)
    settings = get_settings()
    context = await retrieve_context(
        session,
        f"{payload.message} {payload.node_id or ''}",
        settings.embedding_model,
    )
    return await ask_mentor(payload, context, settings)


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
        async with httpx.AsyncClient(timeout=4.0) as client:
            response = await client.post(
                f"{get_settings().sandbox_url.rstrip('/')}/run",
                json=payload.model_dump(),
                headers={"X-Sandbox-Token": get_settings().sandbox_shared_token},
            )
            response.raise_for_status()
            return response.json()
    except Exception:
        # Fallback to local controlled execution if sandbox container is not reachable
        import ast
        import subprocess
        import sys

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
            proc = subprocess.run(
                [sys.executable, "-c", payload.code],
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
