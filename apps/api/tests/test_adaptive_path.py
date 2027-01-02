from datetime import UTC, datetime
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes.roadmap import get_next_step
from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import LearningObjective, ReviewState, UserLessonProgress
from app.db.session import SessionLocal
from app.main import app
from app.services import adaptive_path
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_disabled_does_not_read_evidence(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", False)
    async with SessionLocal() as db:
        assert await get_next_step("unused", db) == {"status": "retention_disabled", "next_step": None}


@pytest.mark.asyncio
async def test_no_evidence_is_not_a_gap(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    async with SessionLocal() as db:
        assert await get_next_step(str(uuid4()), db) == {"status": "no_evidence", "next_step": None}


@pytest.mark.asyncio
async def test_suggestion_is_eligible_personal_and_actionable(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user = str(uuid4())
    accuracy = 0.25
    print_accuracy = 0

    async def samples(_db, user_id):
        assert user_id == user
        return [{"objective_id": key, "attempts": attempts, "accuracy": rate}
                for key, attempts, rate in [("pc-1-conversion", 4, accuracy),
                                             ("pc-1-print", 1, print_accuracy), ("pc-1-division", 10, 0)]]

    monkeypatch.setattr(adaptive_path, "objective_mastery", samples)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        for key, status in [("pc-1-conversion", "scheduled"), ("pc-1-print", "scheduled"),
                            ("pc-1-division", "suspended")]:
            obj = await db.get(LearningObjective, key)
            db.add(ReviewState(user_id=user, objective_id=key, status=status,
                               due_at=datetime.now(UTC), active_content_revision=obj.content_revision))
        await db.flush()
        assert (await get_next_step(user, db))["status"] == "no_eligible_evidence"
        db.add(UserLessonProgress(user_id=user, lesson_id="lesson-python-core-1", is_completed=True))
        await db.flush()
        result = await get_next_step(user, db)
        assert result["status"] == "recommended"
        step = result["next_step"]
        assert (step["objective_id"], step["independent_attempts"], step["independent_accuracy"]) == (
            "pc-1-conversion", 4, 0.25,
        )
        assert step["action"] == {"kind": "revisit_lesson", "href": "/lessons/lesson-python-core-1"}
        accuracy = 1
        assert (await get_next_step(user, db))["next_step"]["objective_id"] == "pc-1-print"
        print_accuracy = 1
        assert (await get_next_step(user, db)) == {"status": "no_observed_gap", "next_step": None}


@pytest.mark.asyncio
async def test_route_uses_authenticated_identity(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = "/api/v1/roadmap/next-step"
        assert (await client.get(path)).status_code == 401
        r = await client.get(path, headers={"Authorization": f"Bearer {create_access_token(str(uuid4()))}"})
        assert r.status_code == 200
        assert r.json() == {"status": "no_evidence", "next_step": None}
