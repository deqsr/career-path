"""Explicit private review-priority read; no model or runner calls."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.core.config import get_settings
from app.services.review_priorities import review_priorities

router = APIRouter(tags=["review-priorities"])


@router.get("/review-priorities")
async def get_review_priorities(
    objective_id: Annotated[str | None, Query(max_length=64)] = None,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    if not get_settings().retention_enabled:
        return {"status": "retention_disabled", "priorities": []}
    return await review_priorities(session, user_id, objective_id)
