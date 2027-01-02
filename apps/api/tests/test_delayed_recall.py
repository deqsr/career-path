from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import (
    RetentionAttempt,
    RetentionEvaluation,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.db.session import SessionLocal
from app.main import app
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_recall_windows_count_actual_gaps_and_exclude_intervening_hints(monkeypatch):
    now = datetime(2026, 10, 1, tzinfo=UTC)
    owner, stranger = str(uuid4()), str(uuid4())
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        for user in (owner, stranger):
            state = ReviewState(user_id=user, objective_id="pc-1-conversion",
                                due_at=now, status="scheduled")
            db.add(state)
            await db.flush()
            history = [(0, "correct", False), (7, "correct", False),
                       (28, "incorrect", False), (29, "correct", False),
                       (30, "correct", True), (52, "correct", False)] if user == owner else [
                           (0, "correct", False), (22, "correct", False)]
            for day, verdict, hinted in history:
                when = now + timedelta(days=day)
                session = ReviewSession(user_id=user, mode="daily", budget_seconds=600,
                                        timezone="UTC", status="completed", started_at=when)
                db.add(session)
                await db.flush()
                step = SessionStep(session_id=session.id, ordinal=0, review_state_id=state.id,
                                   item_id="pc-1-conversion-a", item_version=1, expected_seconds=60)
                db.add(step)
                await db.flush()
                attempt = RetentionAttempt(user_id=user, session_id=session.id, step_id=step.id,
                                           item_id=step.item_id, item_version=1, attempt_kind="answer",
                                           hinted=hinted, idempotency_key=str(uuid4()), request_hash="x",
                                           evaluation_status=verdict, submitted_at=when)
                db.add(attempt)
                await db.flush()
                db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1, method="deterministic",
                                           status=verdict, rubric_version=1, criteria_results=[],
                                           evaluated_at=when))
        await db.commit()

    def headers(user):
        return {"Authorization": f"Bearer {create_access_token(user)}"}

    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        url = "/api/v1/analytics/delayed-recall"
        response = await client.get(url, headers=headers(owner))
        assert response.status_code == 200
        first, second = response.json()["windows"]
        assert first["sample_count"] == first["correct"] == 1
        assert first["correct_percent"] == 100.0
        assert second["sample_count"] == second["incorrect"] == 1
        assert second["correct_percent"] == 0.0
        empty = await client.get(url, headers=headers(str(uuid4())))
        assert all(w["sample_count"] == 0 and w["correct_percent"] is None
                   for w in empty.json()["windows"])
        assert (await client.get(url)).status_code == 401
