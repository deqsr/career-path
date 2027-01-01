from fastapi import APIRouter, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.core.config import get_settings
from app.services.analytics import calculate_readiness, module_progress, weekly_stats
from app.services.delayed_recall import delayed_recall
from app.services.learner_model import objective_mastery

router = APIRouter(tags=["analytics"])


@router.get("/analytics/readiness")
async def get_readiness(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    return await calculate_readiness(user_id, session)


@router.get("/analytics/weekly")
async def get_weekly(user_id: str = UserId, session: AsyncSession = DBSession) -> list:
    return await weekly_stats(user_id, session)


@router.get("/analytics/modules")
async def get_modules(user_id: str = UserId, session: AsyncSession = DBSession) -> list:
    return await module_progress(user_id, session)


@router.get("/analytics/learner-model")
async def get_learner_model(user_id: str = UserId, session: AsyncSession = DBSession) -> list:
    return await objective_mastery(session, user_id)


@router.get("/analytics/delayed-recall")
async def get_delayed_recall(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Private 7–20 day and 21+ day observations, with sample counts."""
    if not get_settings().retention_enabled:
        raise HTTPException(status_code=404, detail="Доказове повторення вимкнено")
    return await delayed_recall(session, user_id)
