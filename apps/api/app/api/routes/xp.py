from fastapi import APIRouter
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.db.models import User, XPTransaction
from app.services.xp import get_xp_profile_data

router = APIRouter(prefix="/xp", tags=["xp"])


@router.get("/profile")
async def get_xp_profile(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    """Returns user's current XP, level, title, and progress percentage."""
    user = await session.get(User, user_id)
    xp = user.xp if user else 0
    return get_xp_profile_data(xp)


@router.get("/history")
async def get_xp_history(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> list[dict]:
    """Returns recent XP transactions."""
    transactions = list(
        (
            await session.scalars(
                select(XPTransaction)
                .where(XPTransaction.user_id == user_id)
                .order_by(desc(XPTransaction.created_at))
                .limit(50)
            )
        ).all()
    )

    return [
        {
            "id": tx.id,
            "amount": tx.amount,
            "reason": tx.reason,
            "source_type": tx.source_type,
            "source_id": tx.source_id,
            "created_at": tx.created_at.isoformat() if tx.created_at else None,
        }
        for tx in transactions
    ]
