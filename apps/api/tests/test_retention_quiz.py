from datetime import UTC, datetime
import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import QuizRun, ReviewItemVersion, UserLessonProgress
from app.db.session import SessionLocal
from app.main import app
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_assigned_quiz_uses_fixed_denominator_and_rejects_invalid_answers(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"quiz-user-{uuid.uuid4()}"
    other = f"quiz-other-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        for number in (1, 2, 3):
            db.add(UserLessonProgress(user_id=user_id, lesson_id=f"lesson-python-core-{number}",
                                      is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        started = await client.post("/api/v1/assessment/retention/modules/python-core/quiz", headers=headers)
        assert started.status_code == 200, started.text
        run = started.json()
        assert run["assigned_count"] >= 2
        assert "correct_option_id" not in str(run)
        first = run["questions"][0]
        async with SessionLocal() as db:
            item = await db.scalar(select(ReviewItemVersion).where(ReviewItemVersion.item_id == first["item_id"]))
            correct_id = item.response_spec["correct_option_id"]
        forbidden = await client.get(f"/api/v1/assessment/retention/quizzes/{run['id']}",
                                     headers={"Authorization": f"Bearer {create_access_token(other)}"})
        assert forbidden.status_code == 404
        path = f"/api/v1/assessment/retention/quizzes/{run['id']}/submit"
        duplicate = await client.post(path, headers=headers, json={"answers": [
            {"item_id": first["item_id"], "option_id": correct_id},
            {"item_id": first["item_id"], "option_id": correct_id},
        ]})
        assert duplicate.status_code == 422
        unknown = await client.post(path, headers=headers, json={"answers": [
            {"item_id": "foreign", "option_id": correct_id},
        ]})
        assert unknown.status_code == 422
        wrong_option = await client.post(path, headers=headers, json={"answers": [
            {"item_id": first["item_id"], "option_id": "made-up"},
        ]})
        assert wrong_option.status_code == 422
        submitted = await client.post(path, headers=headers, json={"answers": [
            {"item_id": first["item_id"], "option_id": correct_id},
        ]})
        assert submitted.status_code == 200, submitted.text
        result = submitted.json()
        assert result["correct_count"] == 1
        assert result["score"] == 1 / run["assigned_count"]
        assert len(result["feedback"]) == run["assigned_count"]
        repeated = await client.post(path, headers=headers, json={"answers": [
            {"item_id": first["item_id"], "option_id": correct_id},
        ]})
        assert repeated.status_code == 200
        changed = await client.post(path, headers=headers, json={"answers": []})
        assert changed.status_code == 409
        async with SessionLocal() as db:
            stored = await db.get(QuizRun, run["id"])
            assert stored.correct_count == 1


@pytest.mark.asyncio
async def test_unlearned_module_cannot_start_learning_quiz(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"quiz-new-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/api/v1/assessment/retention/modules/python-core/quiz", headers=headers)
        assert response.status_code == 409
