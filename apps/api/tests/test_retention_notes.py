import asyncio
import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import (
    LearningObjective,
    NoteRecallDraft,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewState,
    SessionStep,
)
from app.db.session import SessionLocal
from app.main import app
from app.services.recall_grader import GradeResult


@pytest.mark.asyncio
async def test_manual_note_recall_requires_owner_review_and_suspends_on_edit(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-owner-{uuid.uuid4()}"
    other = f"note-other-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    other_headers = {"Authorization": f"Bearer {create_access_token(other)}"}
    body = {"prompt": "Чому потрібен індекс для частого пошуку?",
            "reference": "Індекс прискорює пошук за ключем, але має вартість запису.",
            "rubric": [{"criterion_id": "tradeoff", "description": "Названо швидкість і ціну запису"}]}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "Індекси", "content_markdown": "Індекс прискорює пошук за ключем. " * 4,
        })).json()
        note_id = note["id"]
        manual = await client.post(f"/api/v1/notes/{note_id}/recall-drafts/manual",
                                   headers=headers, json=body)
        assert manual.status_code == 200, manual.text
        draft_id = manual.json()["id"]
        forbidden = await client.post(f"/api/v1/notes/recall-drafts/{draft_id}/publish",
                                      headers=other_headers)
        assert forbidden.status_code == 404
        async with SessionLocal() as db:
            assert await db.get(LearningObjective, f"note:{draft_id}") is None
        published = await client.post(f"/api/v1/notes/recall-drafts/{draft_id}/publish", headers=headers)
        assert published.status_code == 200, published.text
        async with SessionLocal() as db:
            state = await db.scalar(select(ReviewState).where(
                ReviewState.user_id == owner, ReviewState.objective_id == f"note:{draft_id}"))
            assert state is not None and state.status == "new"
        started = await client.post("/api/v1/retention/sessions", headers=headers,
                                    json={"mode": "daily", "budget_seconds": 600})
        assert started.status_code == 201
        active = started.json()
        assert active["next_step"]["item_id"] == f"note:{draft_id}"
        changed = await client.patch(f"/api/v1/notes/{note_id}", headers=headers,
                                     json={"content_markdown": "Текст змінився."})
        assert changed.status_code == 200
        after_change = await client.get(f"/api/v1/retention/sessions/{active['id']}", headers=headers)
        assert after_change.json()["next_step"] is None
        assert after_change.json()["version"] > active["version"]
        async with SessionLocal() as db:
            state = await db.scalar(select(ReviewState).where(
                ReviewState.user_id == owner, ReviewState.objective_id == f"note:{draft_id}"))
            assert state.status == "suspended"
            item = await db.scalar(select(ReviewItemVersion).where(
                ReviewItemVersion.item_id == f"note:{draft_id}"))
            assert item.publication_status == "suspended"
        stale_publish = await client.post(f"/api/v1/notes/recall-drafts/{draft_id}/publish", headers=headers)
        assert stale_publish.status_code == 409
        reconciled = await client.put(f"/api/v1/notes/recall-drafts/{draft_id}", headers=headers,
                                      json={**body, "reference": "Уточнений еталон."})
        assert reconciled.status_code == 200
        republished = await client.post(f"/api/v1/notes/recall-drafts/{draft_id}/publish", headers=headers)
        assert republished.status_code == 200, republished.text
        async with SessionLocal() as db:
            versions = list((await db.scalars(select(ReviewItemVersion).where(
                ReviewItemVersion.item_id == f"note:{draft_id}"
            ).order_by(ReviewItemVersion.version))).all())
            assert [version.version for version in versions] == [1, 2]
            assert versions[0].publication_status == "suspended"
            assert versions[1].publication_status == "published"
        removed = await client.delete(f"/api/v1/notes/{note_id}", headers=headers)
        assert removed.status_code == 200
        async with SessionLocal() as db:
            draft = await db.get(NoteRecallDraft, draft_id)
            assert draft.note_id is None and draft.source_excerpt is None
            item = await db.scalar(select(ReviewItemVersion).where(
                ReviewItemVersion.item_id == f"note:{draft_id}"))
            assert item.source_id is None and item.reference_answer == "[джерело видалено]"


@pytest.mark.asyncio
async def test_generated_questions_need_material_and_never_fallback(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-owner-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "Порожня", "content_markdown": "Надто мало.",
        })).json()
        generated = await client.post(f"/api/v1/notes/{note['id']}/recall-drafts/generate",
                                      headers=headers, json={"count": 2, "ai_connection": {
                                          "api_base_url": "https://example.com/v1", "model": "model", "api_key": "secret"}})
        assert generated.status_code == 422
        assert generated.json()["detail"]["code"] == "insufficient_material"
        old = await client.post("/api/v1/notes/quiz", headers=headers, json={"note_id": note["id"]})
        assert old.status_code == 410


@pytest.mark.asyncio
async def test_deleting_note_redacts_private_history_but_keeps_numeric_attempt(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-owner-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "PRIVATE_TITLE", "content_markdown": "PRIVATE_SOURCE " * 10,
        })).json()
        draft = (await client.post(f"/api/v1/notes/{note['id']}/recall-drafts/manual",
                                   headers=headers, json={
            "prompt": "Поясни PRIVATE_PROMPT на прикладі?",
            "reference": "PRIVATE_REFERENCE описує приклад.",
            "rubric": [{"criterion_id": "core", "description": "PRIVATE_RUBRIC"}],
        })).json()
        published = await client.post(f"/api/v1/notes/recall-drafts/{draft['id']}/publish", headers=headers)
        assert published.status_code == 200, published.text
        started = await client.post("/api/v1/retention/sessions", headers=headers,
                                    json={"mode": "daily", "budget_seconds": 600})
        assert started.status_code == 201, started.text
        session = started.json()
        step = session["next_step"]
        assert step["item_id"] == f"note:{draft['id']}"
        saved = await client.patch(
            f"/api/v1/retention/sessions/{session['id']}/steps/{step['id']}/draft",
            headers=headers, json={"expected_version": session["version"],
                                   "answer_payload": {"kind": "short_answer", "text": "PRIVATE_DRAFT"},
                                   "active_duration_seconds": 5},
        )
        assert saved.status_code == 200, saved.text
        session = saved.json()
        attempted = await client.post(
            f"/api/v1/retention/sessions/{session['id']}/steps/{step['id']}/attempts",
            headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
            json={"expected_version": session["version"], "attempt_kind": "answer",
                  "answer_payload": {"kind": "short_answer", "text": "PRIVATE_ANSWER"},
                  "active_duration_seconds": 17},
        )
        assert attempted.status_code == 200, attempted.text
        attempt_id = attempted.json()["attempt_id"]
        before = await client.get(f"/api/v1/retention/attempts/{attempt_id}/feedback", headers=headers)
        assert before.status_code == 200
        assert before.json()["answer_payload"]["text"] == "PRIVATE_ANSWER"
        async with SessionLocal() as db:
            evaluation = await db.scalar(select(RetentionEvaluation).where(
                RetentionEvaluation.attempt_id == attempt_id))
            evaluation.feedback = "PRIVATE_FEEDBACK"
            evaluation.criteria_results = [{"criterion_id": "core", "evidence": "PRIVATE_EVIDENCE"}]
            await db.commit()
        monkeypatch.setattr(get_settings(), "retention_enabled", False)
        removed = await client.delete(f"/api/v1/notes/{note['id']}", headers=headers)
        monkeypatch.setattr(get_settings(), "retention_enabled", True)
        assert removed.status_code == 200
        after = await client.get(f"/api/v1/retention/attempts/{attempt_id}/feedback", headers=headers)
        assert after.status_code == 200
        assert "PRIVATE_" not in after.text
        restored_session = await client.get(f"/api/v1/retention/sessions/{session['id']}", headers=headers)
        assert "PRIVATE_" not in restored_session.text
        async with SessionLocal() as db:
            objective = await db.get(LearningObjective, f"note:{draft['id']}")
            attempt = await db.get(RetentionAttempt, attempt_id)
            saved_step = await db.get(SessionStep, step["id"])
            evaluation = await db.scalar(select(RetentionEvaluation).where(
                RetentionEvaluation.attempt_id == attempt_id))
            assert "PRIVATE_" not in objective.title
            assert attempt.answer_payload is None
            assert attempt.active_duration_seconds == 17
            assert saved_step.draft_payload is None
            assert evaluation.feedback is None
            assert evaluation.criteria_results == []


@pytest.mark.asyncio
async def test_note_deleted_during_ai_grading_cannot_restore_private_feedback(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    monkeypatch.setattr(get_settings(), "retention_ai_grading_enabled", True)
    owner = f"note-owner-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    grading_started = asyncio.Event()
    allow_grading = asyncio.Event()

    async def fake_grade(*_args, **_kwargs):
        grading_started.set()
        await allow_grading.wait()
        return GradeResult("correct", [{"criterion_id": "core", "status": "met",
                                        "evidence": "PRIVATE_ANSWER"}],
                           "PRIVATE_AI_FEEDBACK", "stub-model")

    monkeypatch.setattr("app.services.recall_grader.grade_short_answer", fake_grade)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "PRIVATE_TITLE", "content_markdown": "PRIVATE_SOURCE " * 10,
        })).json()
        draft = (await client.post(f"/api/v1/notes/{note['id']}/recall-drafts/manual",
                                   headers=headers, json={
            "prompt": "Поясни PRIVATE_PROMPT на прикладі?",
            "reference": "PRIVATE_REFERENCE описує приклад.",
            "rubric": [{"criterion_id": "core", "description": "PRIVATE_RUBRIC"}],
        })).json()
        await client.post(f"/api/v1/notes/recall-drafts/{draft['id']}/publish", headers=headers)
        session = (await client.post("/api/v1/retention/sessions", headers=headers,
                                     json={"mode": "daily", "budget_seconds": 600})).json()
        step = session["next_step"]
        attempt_task = asyncio.create_task(client.post(
            f"/api/v1/retention/sessions/{session['id']}/steps/{step['id']}/attempts",
            headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
            json={"expected_version": session["version"], "attempt_kind": "answer",
                  "answer_payload": {"kind": "short_answer", "text": "PRIVATE_ANSWER"},
                  "active_duration_seconds": 17,
                  "ai_connection": {"api_base_url": "https://example.com/v1", "model": "stub-model",
                                    "api_key": "test-key"}},
        ))
        try:
            await asyncio.wait_for(grading_started.wait(), timeout=5)
            removed = await client.delete(f"/api/v1/notes/{note['id']}", headers=headers)
            assert removed.status_code == 200, removed.text
        finally:
            allow_grading.set()
        attempted = await asyncio.wait_for(attempt_task, timeout=5)
        assert attempted.status_code == 200, attempted.text
        feedback = await client.get(
            f"/api/v1/retention/attempts/{attempted.json()['attempt_id']}/feedback", headers=headers)
        assert feedback.status_code == 200
        assert "PRIVATE_" not in feedback.text
