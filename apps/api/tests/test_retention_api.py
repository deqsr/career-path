import uuid
from datetime import UTC, datetime

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError
from sqlalchemy import event, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas.retention import AttemptCreate, DailySessionCreate, DraftUpdate
from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import (
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
    User,
    UserLessonProgress,
)
from app.db.session import SessionLocal, engine
from app.main import app
from app.services.recall_grader import GradingUnavailable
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


@pytest.mark.parametrize("payload", [
    {"kind": "short_answer", "text": "x" * 4000},
    {"kind": "code", "code": "😀" * 3000},
])
def test_answer_contract_accepts_exact_upper_limits(payload: dict) -> None:
    result = AttemptCreate.model_validate({
        "expected_version": 1, "attempt_kind": "answer", "answer_payload": payload,
        "active_duration_seconds": 3600,
    })
    assert result.answer_payload.kind == payload["kind"]


@pytest.mark.asyncio
async def test_attempt_save_failure_is_distinct_from_ai_outage_and_can_retry(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    monkeypatch.setattr(get_settings(), "retention_ai_grading_enabled", True)
    user_id = f"retention-save-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "Списки", "content_markdown": "Метод append змінює наявний список.",
        })).json()
        draft = await client.post(f"/api/v1/notes/{note['id']}/recall-drafts/manual",
                                  headers=headers, json={
            "prompt": "Що зміниться після виклику append для списку?",
            "reference": "Метод append змінить наявний список.",
            "rubric": [{"criterion_id": "mutation", "description": "Названо зміну наявного списку"}],
        })
        assert draft.status_code == 200, draft.text
        published = await client.post(
            f"/api/v1/notes/recall-drafts/{draft.json()['id']}/publish", headers=headers)
        assert published.status_code == 200, published.text
        started = await client.post("/api/v1/retention/sessions", headers=headers,
                                    json={"mode": "daily", "budget_seconds": 600})
        assert started.status_code == 201, started.text
        snap = started.json()
        step = snap["next_step"]
        assert step["kind"] == "short_answer"
        path = f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}/attempts"
        key = str(uuid.uuid4())
        payload = {
            "expected_version": snap["version"], "attempt_kind": "answer",
            "answer_payload": {"kind": "short_answer", "text": "append змінює той самий список"},
            "active_duration_seconds": 23,
            "ai_consent": True,
            "ai_connection": {"api_base_url": "https://example.com/v1", "model": "stub-model",
                              "api_key": "secret-key"},
        }

        original_commit = AsyncSession.commit
        failed_once = False

        async def fail_first_commit(self: AsyncSession) -> None:
            nonlocal failed_once
            if not failed_once:
                failed_once = True
                raise SQLAlchemyError("simulated write failure")
            await original_commit(self)

        with monkeypatch.context() as patcher:
            patcher.setattr(AsyncSession, "commit", fail_first_commit)
            unsaved = await client.post(path, headers={**headers, "Idempotency-Key": key}, json=payload)
        assert unsaved.status_code == 503, unsaved.text
        assert unsaved.json()["detail"] == {"code": "attempt_not_saved", "retryable": True}
        async with SessionLocal() as db:
            attempts = list((await db.scalars(select(RetentionAttempt).where(
                RetentionAttempt.user_id == user_id))).all())
            assert attempts == []

        async def unavailable_grader(*_args, **_kwargs):
            raise GradingUnavailable()

        monkeypatch.setattr("app.services.recall_grader.grade_short_answer", unavailable_grader)
        saved = await client.post(path, headers={**headers, "Idempotency-Key": key}, json=payload)
        assert saved.status_code == 200, saved.text
        assert saved.json()["evaluation_status"] == "unavailable"
        attempt_id = saved.json()["attempt_id"]
        repeated = await client.post(path, headers={**headers, "Idempotency-Key": key}, json=payload)
        assert repeated.status_code == 200
        assert repeated.json()["attempt_id"] == attempt_id
        feedback = await client.get(f"/api/v1/retention/attempts/{attempt_id}/feedback", headers=headers)
        assert feedback.status_code == 200
        assert feedback.json()["answer_payload"]["text"] == payload["answer_payload"]["text"]
        async with SessionLocal() as db:
            attempts = list((await db.scalars(select(RetentionAttempt).where(
                RetentionAttempt.user_id == user_id))).all())
            assert len(attempts) == 1
            assert attempts[0].evaluation_status == "unavailable"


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
        retry_count = snap["retry_count"]
        while snap["next_step"]:
            step = snap["next_step"]
            response = await client.post(
                f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}/attempts",
                headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
                json={"expected_version": snap["version"], "attempt_kind": "dont_remember",
                      "active_duration_seconds": 5},
            )
            assert response.status_code == 200, response.text
            snap = response.json()["snapshot"]
        finish_statements: list[str] = []

        def record_finish(_connection, _cursor, statement, _parameters, _context, _executemany) -> None:
            if statement.lstrip().lower().startswith("select"):
                finish_statements.append(statement)

        event.listen(engine.sync_engine, "before_cursor_execute", record_finish)
        try:
            finished = await client.patch(f"/api/v1/retention/sessions/{snap['id']}",
                                          headers=headers,
                                          json={"action": "finish", "expected_version": snap["version"]})
        finally:
            event.remove(engine.sync_engine, "before_cursor_execute", record_finish)
        assert finished.status_code == 200, finished.text
        assert len(finish_statements) <= 18
        summary = finished.json()["summary"]
        assert summary["unique_total"] == 3
        assert summary["retry_count"] >= retry_count
        assert summary["finalized"] == 3
        assert summary["failed"] == 3
        assert len(summary["scheduled"]) == 3
        assert all(item["due_at"] and item["title"] for item in summary["scheduled"])

        statements: list[str] = []

        def record_select(_connection, _cursor, statement, _parameters, _context, _executemany) -> None:
            if statement.lstrip().lower().startswith("select"):
                statements.append(statement)

        event.listen(engine.sync_engine, "before_cursor_execute", record_select)
        try:
            reopened = await client.get(f"/api/v1/retention/sessions/{snap['id']}", headers=headers)
        finally:
            event.remove(engine.sync_engine, "before_cursor_execute", record_select)
        assert reopened.status_code == 200
        assert reopened.json()["summary"] == summary
        assert len(statements) <= 10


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
                  "ai_consent": True,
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
        pending_snapshot = submitted.json()["snapshot"]
        finished = await client.patch(f"/api/v1/retention/sessions/{snap['id']}", headers=headers,
                                      json={"action": "finish", "expected_version": pending_snapshot["version"]})
        assert finished.status_code == 200
        summary = finished.json()["summary"]
        assert summary["unique_total"] == 1
        assert summary["pending"] == 1
        assert summary["finalized"] == 0
        assert summary["independent"] == 0
        assert summary["scheduled"] == []
        self_checked = await client.post(
            f"/api/v1/retention/attempts/{submitted.json()['attempt_id']}/self-check",
            headers=headers,
            json={"expected_version": finished.json()["version"],
                  "decisions": [{"criterion_id": item["criterion_id"], "status": "met"}
                                for item in feedback.json()["rubric"]]},
        )
        assert self_checked.status_code == 200, self_checked.text
        checked_summary = self_checked.json()["snapshot"]["summary"]
        assert checked_summary["self_checked"] == 1
        assert checked_summary["independent"] == 0
        assert checked_summary["pending"] == 0
        assert checked_summary["xp_awarded"] == 0
        async with SessionLocal() as db:
            saved = await db.get(RetentionAttempt, submitted.json()["attempt_id"])
            assert saved.answer_payload == {"kind": "short_answer", "text": "0 is falsy but not None"}
            assert "transient-secret" not in str(saved.__dict__)


@pytest.mark.asyncio
async def test_feedback_previews_schedule_and_effort_changes_only_after_feedback(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id, session_id, step_id, attempt_id = (str(uuid.uuid4()) for _ in range(4))
    now = datetime.now(UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        item = await db.scalar(select(ReviewItemVersion).where(
            ReviewItemVersion.item_id == "pc-1-conversion-a",
        ))
        assert item is not None
        db.add(User(id=user_id, email=f"{user_id}@test.invalid", password_hash="unused", xp=0))
        state = ReviewState(user_id=user_id, objective_id=item.objective_id,
                            due_at=now, status="scheduled", active_content_revision=1)
        db.add(state)
        db.add(ReviewSession(id=session_id, user_id=user_id, mode="daily", budget_seconds=600,
                             timezone="UTC", status="active", version=1))
        await db.flush()
        original_cycle = state.due_cycle
        db.add(SessionStep(id=step_id, session_id=session_id, ordinal=0,
                           review_state_id=state.id, item_id=item.item_id, item_version=item.version,
                           due_cycle=original_cycle, expected_seconds=75, status="feedback"))
        db.add(RetentionAttempt(id=attempt_id, user_id=user_id, session_id=session_id,
                                step_id=step_id, item_id=item.item_id, item_version=item.version,
                                attempt_kind="answer", answer_payload={"kind": "choice", "option_id":
                                item.response_spec["correct_option_id"]},
                                answer_hash="a", active_duration_seconds=10, effort="good",
                                idempotency_key=str(uuid.uuid4()), request_hash="a", evaluation_status="correct"))
        db.add(RetentionEvaluation(attempt_id=attempt_id, revision=1, method="deterministic",
                                   status="correct", criteria_results=[], rubric_version=item.version))
        await db.commit()

    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        initial = await client.get(f"/api/v1/retention/attempts/{attempt_id}/feedback", headers=headers)
        assert initial.status_code == 200
        assert initial.json()["schedule_preview"]["rating"] == 3
        assert initial.json()["schedule_preview"]["provisional"] is True
        assert initial.json()["xp_pending"] == 10
        changed = await client.post(f"/api/v1/retention/attempts/{attempt_id}/effort", headers=headers,
                                    json={"expected_version": 1, "effort": "easy"})
        assert changed.status_code == 200, changed.text
        assert changed.json()["snapshot"]["version"] == 2
        updated = await client.get(f"/api/v1/retention/attempts/{attempt_id}/feedback", headers=headers)
        assert updated.json()["evaluation_status"] == "correct"
        assert updated.json()["schedule_preview"]["rating"] == 4
        assert updated.json()["schedule_preview"]["interval_days"] == 3
        async with SessionLocal() as db:
            state = await db.scalar(select(ReviewState).where(ReviewState.user_id == user_id))
            assert state.due_cycle == original_cycle
            assert state.due_at.replace(tzinfo=None) == now.replace(tzinfo=None)
        finished = await client.patch(f"/api/v1/retention/sessions/{session_id}", headers=headers,
                                      json={"action": "finish", "expected_version": 2})
        assert finished.status_code == 200, finished.text
        assert finished.json()["summary"]["xp_awarded"] == 10
        final = await client.get(f"/api/v1/retention/attempts/{attempt_id}/feedback", headers=headers)
        assert final.json()["schedule_preview"]["provisional"] is False
        assert final.json()["schedule_preview"]["interval_days"] == 3
        locked = await client.post(f"/api/v1/retention/attempts/{attempt_id}/effort", headers=headers,
                                   json={"expected_version": finished.json()["version"], "effort": "hard"})
        assert locked.status_code == 409


@pytest.mark.asyncio
async def test_short_answer_provider_requires_explicit_consent_for_attempt_and_reevaluation(monkeypatch) -> None:
    from app.services.recall_grader import GradeResult

    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    monkeypatch.setattr(get_settings(), "retention_ai_grading_enabled", True)
    user_id = f"fixture-ai-consent-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={3})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-3",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
    provider_calls = 0

    async def fake_grade(*args, **kwargs):
        nonlocal provider_calls
        provider_calls += 1
        return GradeResult("correct", [], "fixture", "fixture-model")

    monkeypatch.setattr("app.services.recall_grader.grade_short_answer", fake_grade)
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    connection = {"api_base_url": "https://fixture.invalid/v1", "model": "fixture", "api_key": "fake"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        started = await client.post("/api/v1/retention/sessions", headers=headers,
                                   json={"mode": "practice", "objective_id": "pc-3-none", "limit": 1})
        assert started.status_code == 201
        snap = started.json()
        step = snap["next_step"]
        path = f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}/attempts"
        attempt_headers = {**headers, "Idempotency-Key": str(uuid.uuid4())}
        normal = {"expected_version": snap["version"], "attempt_kind": "answer",
                  "answer_payload": {"kind": "short_answer", "text": "fixture answer"},
                  "active_duration_seconds": 12}
        missing = await client.post(path, headers=attempt_headers, json={**normal, "ai_connection": connection})
        assert missing.status_code == 422 and missing.json()["detail"]["code"] == "ai_consent_required"
        invalid = await client.post(path, headers=attempt_headers, json={**normal, "ai_consent": True})
        assert invalid.status_code == 422 and invalid.json()["detail"]["code"] == "ai_consent_scope_invalid"
        assert provider_calls == 0
        async with SessionLocal() as db:
            assert not list(await db.scalars(select(RetentionAttempt).where(RetentionAttempt.user_id == user_id)))
        submitted = await client.post(path, headers=attempt_headers, json=normal)
        assert submitted.status_code == 200 and submitted.json()["evaluation_status"] == "unavailable"
        assert provider_calls == 0
        attempt = submitted.json()
        reevaluate = f"/api/v1/retention/attempts/{attempt['attempt_id']}/reevaluate"
        body = {"expected_version": attempt["snapshot"]["version"], "ai_connection": connection}
        denied = await client.post(reevaluate, headers=headers, json=body)
        assert denied.status_code == 422 and denied.json()["detail"]["code"] == "ai_consent_required"
        assert provider_calls == 0
        accepted = await client.post(reevaluate, headers=headers, json={**body, "ai_consent": True})
        assert accepted.status_code == 200 and accepted.json()["evaluation_status"] == "correct"
        assert provider_calls == 1
