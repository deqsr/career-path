import httpx
from fastapi import APIRouter, Depends, HTTPException, status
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
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(
                f"{get_settings().sandbox_url.rstrip('/')}/run",
                json=payload.model_dump(),
                headers={"X-Sandbox-Token": get_settings().sandbox_shared_token},
            )
            response.raise_for_status()
            return response.json()
    except httpx.HTTPError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Середовище виконання тимчасово недоступне.",
        ) from error
