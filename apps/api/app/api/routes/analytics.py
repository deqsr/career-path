from fastapi import APIRouter, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.core.config import get_settings
from app.services.analytics import calculate_readiness, module_progress, weekly_stats
from app.services.code_check_status import code_check_status
from app.services.delayed_recall import delayed_recall
from app.services.learner_model import objective_mastery
from app.services.objective_coverage import objective_coverage
from app.services.revisit_comparison import objective_revisit_comparison
from app.services.weekly_review_progress import weekly_review_progress

router = APIRouter(tags=["analytics"])


@router.get("/analytics/code-check-status")
async def get_code_check_status(user_id: str = UserId) -> dict:
    """Private on-demand status; does not run or verify learner code."""
    return await code_check_status(get_settings())


@router.get("/analytics/readiness")
async def get_readiness(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    return await calculate_readiness(user_id, session)


@router.get("/analytics/learner-evidence")
async def get_learner_evidence(user_id: str = UserId, session: AsyncSession = DBSession) -> list:
    """Historical authored observations for the current account, not mastery."""
    from app.services.learner_model import objective_evidence

    return await objective_evidence(session, user_id)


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


@router.get("/analytics/revisit-comparison")
async def get_revisit_comparison(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Private same-item observations, not mastery or a causal learning effect."""
    if not get_settings().retention_enabled:
        raise HTTPException(status_code=404, detail="Доказове повторення вимкнено")
    return await objective_revisit_comparison(session, user_id)


@router.get("/analytics/weekly-review-progress")
async def get_weekly_review_progress(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Private current-week verified attempt counts for learner planning."""
    if not get_settings().retention_enabled:
        raise HTTPException(status_code=404, detail="Доказове повторення вимкнено")
    return await weekly_review_progress(session, user_id)


@router.get("/analytics/objective-coverage")
async def get_objective_coverage(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Current authored review coverage for private learner planning."""
    if not get_settings().retention_enabled:
        raise HTTPException(status_code=404, detail="Доказове повторення вимкнено")
    return await objective_coverage(session, user_id)
