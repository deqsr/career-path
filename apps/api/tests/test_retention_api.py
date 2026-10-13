import uuid
from datetime import UTC, datetime

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from sqlalchemy import select

from app.api.schemas.retention import AttemptCreate, DailySessionCreate, DraftUpdate
from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import RetentionAttempt, ReviewState, UserLessonProgress
from app.db.session import SessionLocal
from app.main import app
from app.services.review_catalog import enrol_user, publish_module


@pytest.mark.parametrize(
    "payload",
    [
        {"kind": "short_answer", "text": "  "},
        {"kind": "short_answer", "text": "x" * 4001},
        {"kind": "predict_output", "stdout": ""},
        {"kind": "predict_output", "no_output": False},
        {"kind": "choice", "option_id": ""},
        {"kind": "code", "code": "x" * 12001},
        {"kind": "code", "code": "😀" * 3001},
    ],
)
def test_invalid_answer_payloads_rejected(payload: dict) -> None:
    with pytest.raises(ValidationError):
        AttemptCreate.model_validate(
            {"expected_version": 1, "attempt_kind": "answer", "answer_payload": payload,
             "active_duration_seconds": 0}
        )


def test_answer_kind_and_version_constraints() -> None:
    with pytest.raises(ValidationError):
        AttemptCreate.model_validate({"expected_version": 0, "attempt_kind": "skip",
                                      "active_duration_seconds": 0})
    with pytest.raises(ValidationError):
        AttemptCreate.model_validate({"expected_version": 1, "attempt_kind": "skip",
                                      "answer_payload": {"kind": "choice", "option_id": "a"},
                                      "active_duration_seconds": 0})
    with pytest.raises(ValidationError):
        DraftUpdate.model_validate({"expected_version": 1, "answer_payload":
                                    {"kind": "code", "code": "x"},
                                    "active_duration_seconds": 3601})
    with pytest.raises(ValidationError):
        DailySessionCreate.model_validate({"mode": "daily", "budget_seconds": 601})


def test_valid_no_output_and_unicode_limit() -> None:
    result = AttemptCreate.model_validate(
        {"expected_version": 1, "attempt_kind": "answer",
         "answer_payload": {"kind": "predict_output", "no_output": True},
         "active_duration_seconds": 10}
    )
    assert result.answer_payload.kind == "predict_output"


@pytest.mark.asyncio
async def test_canonical_attempt_is_hidden_until_submit_and_idempotent(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"retention-api-{uuid.uuid4()}"
    other_id = f"retention-other-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        started = await client.post("/api/v1/retention/sessions", headers=headers,
                                    json={"mode": "daily", "budget_seconds": 600})
        assert started.status_code == 201, started.text
        snap = started.json()
        step = snap["next_step"]
        assert step and "reference_answer" not in step
        assert "correct_option_id" not in str(step)
        forbidden = await client.get(f"/api/v1/retention/sessions/{snap['id']}",
                                     headers={"Authorization": f"Bearer {create_access_token(other_id)}"})
        assert forbidden.status_code == 404
        invalid = await client.post(
            f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}/attempts",
            headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
            json={"expected_version": snap["version"], "attempt_kind": "answer",
                  "answer_payload": {"kind": "short_answer", "text": " "},
                  "active_duration_seconds": 10},
        )
        assert invalid.status_code == 422
        answer = ({"kind": "choice", "option_id": step["options"][0]["option_id"]}
                  if step["kind"] == "choice" else {"kind": "predict_output", "stdout": "wrong"})
        payload = {"expected_version": snap["version"], "attempt_kind": "answer",
                   "answer_payload": answer, "active_duration_seconds": 10}
        key = str(uuid.uuid4())
        path = f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}/attempts"
        first = await client.post(path, headers={**headers, "Idempotency-Key": key}, json=payload)
        assert first.status_code == 200, first.text
        repeated = await client.post(path, headers={**headers, "Idempotency-Key": key}, json=payload)
        assert repeated.status_code == 200
        assert repeated.json()["attempt_id"] == first.json()["attempt_id"]
        changed = await client.post(path, headers={**headers, "Idempotency-Key": key},
                                    json={**payload, "active_duration_seconds": 11})
        assert changed.status_code == 409
        feedback = await client.get(f"/api/v1/retention/attempts/{first.json()['attempt_id']}/feedback",
                                    headers=headers)
        assert feedback.status_code == 200
        assert feedback.json()["reference_answer"]
        if step["kind"] == "choice":
            selected = next(option["text"] for option in step["options"]
                            if option["option_id"] == answer["option_id"])
            assert feedback.json()["selected_option_text"] == selected


@pytest.mark.asyncio
async def test_failed_item_retries_only_after_two_other_steps(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"retention-retry-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
        await enrol_user(db, user_id)
        for state in (await db.scalars(select(ReviewState).where(
            ReviewState.user_id == user_id
        ))).all():
            state.status = "scheduled"
        await db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        start = await client.post("/api/v1/retention/sessions", headers=headers,
                                  json={"mode": "daily", "budget_seconds": 900})
        snap = start.json()
        assert snap["initial_count"] == 3
        first_item = snap["next_step"]["item_id"]
        first_objective = first_item.rsplit("-", 1)[0]
        for index in range(3):
            step = snap["next_step"]
            response = await client.post(
                f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}/attempts",
                headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
                json={"expected_version": snap["version"], "attempt_kind": "dont_remember",
                      "active_duration_seconds": 5},
            )
            assert response.status_code == 200, response.text
            snap = response.json()["snapshot"]
            if index < 2:
                assert snap["retry_count"] == 0
        assert snap["retry_count"] >= 1
        assert snap["initial_count"] == 3
        assert snap["next_step"]["item_id"] != first_item
        assert snap["next_step"]["item_id"].startswith(first_objective)


@pytest.mark.asyncio
async def test_practice_keeps_due_state_unchanged(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"retention-practice-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
        await enrol_user(db, user_id)
        before = {state.objective_id: (state.due_at, state.due_cycle) for state in
                  (await db.scalars(select(ReviewState).where(ReviewState.user_id == user_id))).all()}
        await db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        started = await client.post("/api/v1/retention/sessions", headers=headers,
                                    json={"mode": "practice", "module_id": "python-core", "limit": 2})
        assert started.status_code == 201, started.text
        snap = started.json()
        assert snap["mode"] == "practice" and snap["initial_count"] > 0
        step = snap["next_step"]
        attempted = await client.post(
            f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}/attempts",
            headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
            json={"expected_version": snap["version"], "attempt_kind": "dont_remember",
                  "active_duration_seconds": 5},
        )
        assert attempted.status_code == 200
        snap = attempted.json()["snapshot"]
        finished = await client.patch(f"/api/v1/retention/sessions/{snap['id']}", headers=headers,
                                      json={"action": "finish", "expected_version": snap["version"]})
        assert finished.status_code == 200, finished.text
        assert finished.json()["summary"]["xp_awarded"] == 0
    async with SessionLocal() as db:
        after = {state.objective_id: (state.due_at, state.due_cycle) for state in
                 (await db.scalars(select(ReviewState).where(ReviewState.user_id == user_id))).all()}
        assert after == before


@pytest.mark.asyncio
async def test_uncalibrated_ai_keeps_saved_short_answer_unverified(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    monkeypatch.setattr(get_settings(), "retention_ai_grading_enabled", False)
    user_id = f"retention-ai-gate-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-3",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        started = await client.post("/api/v1/retention/sessions", headers=headers,
                                    json={"mode": "practice", "objective_id": "pc-3-none", "limit": 1})
        assert started.status_code == 201, started.text
        snap = started.json()
        step = snap["next_step"]
        assert step["kind"] == "short_answer"
        submitted = await client.post(
            f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}/attempts",
            headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
            json={"expected_version": snap["version"], "attempt_kind": "answer",
                  "answer_payload": {"kind": "short_answer", "text": "0 is falsy but not None"},
                  "active_duration_seconds": 12,
                  "ai_connection": {"api_base_url": "http://localhost:20128/v1",
                                    "model": "not-called", "api_key": "transient-secret"}},
        )
        assert submitted.status_code == 200, submitted.text
        assert submitted.json()["evaluation_status"] == "unavailable"
        feedback = await client.get(
            f"/api/v1/retention/attempts/{submitted.json()['attempt_id']}/feedback", headers=headers)
        assert feedback.status_code == 200
        assert feedback.json()["can_dispute"] is False
        assert feedback.json()["answer_payload"]["text"] == "0 is falsy but not None"
        assert "transient-secret" not in submitted.text + feedback.text
        async with SessionLocal() as db:
            saved = await db.get(RetentionAttempt, submitted.json()["attempt_id"])
            assert saved.answer_payload == {"kind": "short_answer", "text": "0 is falsy but not None"}
            assert "transient-secret" not in str(saved.__dict__)
