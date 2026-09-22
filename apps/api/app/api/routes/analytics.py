from fastapi import APIRouter
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.services.analytics import calculate_readiness, module_progress, weekly_stats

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
