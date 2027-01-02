from datetime import UTC, datetime
from uuid import uuid4

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.api.schemas.retention import AIConnection
from app.db.models import (
    RetentionAttempt,
    RetentionEvaluation,
    ReviewSession,
    ReviewState,
    SessionStep,
    UserLessonProgress,
)
from app.db.session import SessionLocal
from app.services import gap_self_check
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_only_public_metadata_forwarded_with_verified_gap_and_matching_preview(monkeypatch):
    user = str(uuid4())
    goal = "pc-1-conversion"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        assert (await gap_self_check.preview_gap_self_check(db, user, goal, "en"))["status"] == "no_verified_gap"
        state = ReviewState(user_id=user, objective_id=goal, due_at=datetime.now(UTC))
        review = ReviewSession(id=str(uuid4()), user_id=user, mode="daily", budget_seconds=600, timezone="UTC",
                               status="completed")
        db.add_all([state, review, UserLessonProgress(user_id=user, lesson_id="lesson-python-core-1", is_completed=True)])
        await db.flush()
        step = SessionStep(id=str(uuid4()), session_id=review.id, ordinal=0, review_state_id=state.id,
                           item_id="pc-1-conversion-a", item_version=1, expected_seconds=60)
        attempt = RetentionAttempt(
            id=str(uuid4()), user_id=user, session_id=review.id, step_id=step.id,
            item_id=step.item_id, item_version=1, attempt_kind="answer", active_duration_seconds=15,
            idempotency_key=str(uuid4()), request_hash="x", answer_payload={"text": "private_fixture"},
            evaluation_status="incorrect",
        )
        db.add_all([step, attempt])
        await db.flush()
        db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1, method="deterministic",
                                   status="incorrect", criteria_results=[], rubric_version=1))
        await db.flush()
        preview = await gap_self_check.preview_gap_self_check(db, user, goal, "en")
        assert preview["status"] == "ready" and preview["imperfect_attempts"] == 1
        assert (await gap_self_check.preview_gap_self_check(db, str(uuid4()), goal, "en"))["status"] == "no_verified_gap"

        connection = AIConnection(api_base_url="http://127.0.0.1/v1", model="fixture", api_key="fake")

        provider_calls = 0

        async def mock_call(_connection, messages, _settings):
            nonlocal provider_calls
            provider_calls += 1
            assert user not in str(messages) and attempt.id not in str(messages)
            assert "private_fixture" not in str(messages) and goal not in str(messages)
            assert preview["preview"]["objective_title"] in messages[1]["content"]
            return '{"question":"What observable result would verify your understanding?"}'

        monkeypatch.setattr(gap_self_check, "request_completion", mock_call)
        payload = gap_self_check.GapSelfCheckRequest(
            consent=True, preview_digest=preview["preview_digest"], response_locale="en", ai_connection=connection)
        with pytest.raises(HTTPException) as mismatch:
            await gap_self_check.generate_gap_self_check(db, user, goal, payload.model_copy(update={"preview_digest": "0" * 64}))
        assert mismatch.value.status_code == 409
        assert (await gap_self_check.generate_gap_self_check(db, str(uuid4()), goal, payload))["status"] == "no_verified_gap"
        # Another tab starts a practice after the learner previewed the data.
        active = ReviewSession(user_id=user, mode="practice", budget_seconds=0, timezone="UTC", status="paused")
        db.add(active)
        await db.flush()
        assert (await gap_self_check.preview_gap_self_check(db, user, goal, "en")) == {
            "status": "active_session", "preview": None,
        }
        blocked = await gap_self_check.generate_gap_self_check(db, user, goal, payload)
        assert blocked["status"] == "active_session" and blocked["draft"] is None
        assert provider_calls == 0
        active.status = "completed"
        await db.flush()
        result = await gap_self_check.generate_gap_self_check(db, user, goal, payload)
        assert result["status"] == "ai_draft" and not result["graded"] and not result["published"]

        async def unavailable(*args):
            raise gap_self_check.GatewayUnavailable()

        monkeypatch.setattr(gap_self_check, "request_completion", unavailable)
        fallback = await gap_self_check.generate_gap_self_check(db, user, goal, payload)
        assert fallback["status"] == "rule_based_fallback" and fallback["verified"] is False


def test_explicit_consent_and_strict_plain_text():
    with pytest.raises(ValidationError):
        gap_self_check.GapSelfCheckRequest.model_validate({"consent": False, "preview_digest": "x" * 64})
    with pytest.raises(ValidationError):
        gap_self_check.SelfCheckQuestion.model_validate({"question": "Can this run?","code": "fixture"})
    with pytest.raises(ValidationError):
        gap_self_check.SelfCheckQuestion.model_validate({"question": "Please run `example`?"})
