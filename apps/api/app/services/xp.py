from math import floor, sqrt

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User, XPTransaction


def xp_for_level(level: int) -> int:
    """Returns minimum cumulative XP required to reach a specific level.
    Level 1: 0
    Level 2: 100
    Level 3: 250
    Level 4: 450
    Level 5: 700
    ...
    Formula: 25 * level * (level - 1) (roughly quadratic, smooth progression)
    """
    if level <= 1:
        return 0
    return 25 * level * (level - 1)


def calculate_level(xp: int) -> int:
    """Calculates user level based on cumulative XP."""
    if xp <= 0:
        return 1
    # Inverse of 25 * l^2 - 25 * l - xp = 0
    # l = (25 + sqrt(625 + 100 * xp)) / 50
    raw = (25 + sqrt(625 + 100 * xp)) / 50
    return max(1, floor(raw))


def get_xp_profile_data(xp: int) -> dict:
    """Calculates level, bounds, and progress percentage for UI displays."""
    level = calculate_level(xp)
    base_xp = xp_for_level(level)
    next_xp = xp_for_level(level + 1)
    needed = max(1, next_xp - base_xp)
    current_in_level = max(0, xp - base_xp)
    progress_percent = min(100, int((current_in_level / needed) * 100))

    return {
        "xp": xp,
        "level": level,
        "base_xp": base_xp,
        "next_level_xp": next_xp,
        "xp_to_next": max(0, next_xp - xp),
        "progress_percent": progress_percent,
        "title": get_level_title(level),
    }


def get_level_title(level: int) -> str:
    """Returns an engineering rank title matching the level."""
    titles = [
        (1, "Beginner Pythonist"),
        (2, "Curious Coder"),
        (3, "Syntax Apprentice"),
        (4, "Junior Backend Explorer"),
        (5, "Junior Backend Developer"),
        (7, "Strong Junior Specialist"),
        (10, "Junior+ API Craftsman"),
        (15, "Production Ready Engineer"),
        (20, "Backend Architect Junior"),
    ]
    current = titles[0][1]
    for min_lvl, name in titles:
        if level >= min_lvl:
            current = name
    return current


async def award_xp(
    session: AsyncSession,
    user_id: str,
    amount: int,
    reason: str,
    source_type: str,
    source_id: str | None = None,
) -> tuple[int, int, bool]:
    """Awards XP to user, logs transaction, updates user level if upgraded.
    Returns: (new_xp, new_level, did_level_up)
    """
    user = await session.get(User, user_id)
    if not user:
        # Fallback if mock user or user not in DB yet
        return amount, calculate_level(amount), False

    prev_level = user.level or calculate_level(user.xp or 0)
    user.xp = (user.xp or 0) + amount
    new_level = calculate_level(user.xp)
    did_level_up = new_level > prev_level
    user.level = new_level

    tx = XPTransaction(
        user_id=user_id,
        amount=amount,
        reason=reason,
        source_type=source_type,
        source_id=source_id,
    )
    session.add(tx)

    return user.xp, new_level, did_level_up
