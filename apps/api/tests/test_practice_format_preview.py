from datetime import UTC, datetime
from uuid import uuid4

import pytest

from app.core.config import get_settings
from app.db.models import (
    RetentionAttempt,
    ReviewSession,
    ReviewState,
    SessionStep,
    UserLessonProgress,
)
from app.db.session import SessionLocal
from app.services.practice_format_preview import practice_formats
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_preview_reports_real_authored_formats_without_inferred_difficulty(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_code_enabled", True)
    user = str(uuid4())
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(ReviewState(user_id=user, objective_id="pc-1-conversion", due_at=datetime.now(UTC)))
        await db.flush()
        assert (await practice_formats(db, user))["status"] == "no_fresh_eligible_practice"
        db.add(UserLessonProgress(user_id=user, lesson_id="lesson-python-core-1", is_completed=True))
        await db.flush()
        result = await practice_formats(db, user)
        assert result["status"] == "available"
        assert result["difficulty_available"] is False
        [group] = result["formats"]
        assert group["kind"] == "choice" and group["category"] == "regular"
        [choice] = group["choices"]
        assert choice["item_id"].startswith("pc-1-conversion-")
        assert choice["independent_accuracy"] is None and choice["independent_attempts"] == 0
        assert choice["action"]["body"]["objective_id"] == "pc-1-conversion"
        assert await practice_formats(db, str(uuid4())) == {
            "status": "no_fresh_eligible_practice", "formats": [],
            "variant_rechecked_on_start": True, "difficulty_available": False,
        }


@pytest.mark.asyncio
async def test_practice_only_category_is_real_and_respects_code_availability(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_code_enabled", True)
    user = str(uuid4())
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={5})
        state = ReviewState(user_id=user, objective_id="pc-5-comprehension", due_at=datetime.now(UTC))
        review = ReviewSession(id=str(uuid4()), user_id=user, mode="daily", budget_seconds=600, timezone="UTC")
        db.add_all([state, review,
                    UserLessonProgress(user_id=user, lesson_id="lesson-python-core-5", is_completed=True)])
        await db.flush()
        for ordinal, variant in enumerate(("pc-5-comprehension-a", "pc-5-comprehension-b")):
            step = SessionStep(id=str(uuid4()), session_id=review.id, ordinal=ordinal,
                               review_state_id=state.id, item_id=variant, item_version=1, expected_seconds=60)
            db.add(step)
            await db.flush()
            db.add(RetentionAttempt(
                id=str(uuid4()), user_id=user, session_id=review.id, step_id=step.id,
                item_id=variant, item_version=1, attempt_kind="answer",
                active_duration_seconds=15, idempotency_key=str(uuid4()), request_hash="x",
                submitted_at=datetime.now(UTC),
            ))
        await db.flush()
        [group] = (await practice_formats(db, user))["formats"]
        assert group["kind"] == "code" and group["category"] == "practice_only"
        assert group["choices"][0]["item_id"] == "pc-5-comprehension-c"
        monkeypatch.setattr(get_settings(), "retention_code_enabled", False)
        assert (await practice_formats(db, user))["status"] == "no_fresh_eligible_practice"
