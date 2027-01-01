from datetime import UTC, datetime
from uuid import uuid4

import pytest

from app.core.config import get_settings
from app.db.models import ReviewState, UserLessonProgress
from app.db.session import SessionLocal
from app.services import gap_practice
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_gap_practice_uses_authored_eligible_items_and_does_not_enrol(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user = str(uuid4())

    async def evidence(_db, user_id):
        assert user_id == user
        return [{"objective_id": "pc-1-conversion", "accuracy": 0.25, "attempts": 4}]

    monkeypatch.setattr(gap_practice, "objective_mastery", evidence)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        assert (await gap_practice.recommend_gap_practice(db, user))["status"] == "no_fresh_eligible_practice"
        db.add(ReviewState(user_id=user, objective_id="pc-1-conversion", due_at=datetime.now(UTC)))
        await db.flush()
        assert (await gap_practice.recommend_gap_practice(db, user))["status"] == "no_fresh_eligible_practice"
        db.add(UserLessonProgress(user_id=user, lesson_id="lesson-python-core-1", is_completed=True))
        await db.flush()
        result = await gap_practice.recommend_gap_practice(db, user)
        assert result["status"] == "recommended"
        [recommendation] = result["recommendations"]
        assert recommendation["item_id"].startswith("pc-1-conversion-")
        assert recommendation["independent_attempts"] == 4
        assert recommendation["action"]["body"] == {
            "mode": "practice", "objective_id": "pc-1-conversion", "limit": 1,
        }


@pytest.mark.asyncio
async def test_no_evidence_and_disabled(monkeypatch):
    async with SessionLocal() as db:
        monkeypatch.setattr(get_settings(), "retention_enabled", False)
        assert (await gap_practice.recommend_gap_practice(db, "none"))["status"] == "retention_disabled"
        monkeypatch.setattr(get_settings(), "retention_enabled", True)
        assert (await gap_practice.recommend_gap_practice(db, str(uuid4()))) == {
            "status": "no_evidence", "recommendations": [],
        }
