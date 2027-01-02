import asyncio
import json
import uuid
from datetime import UTC, datetime

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event, select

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
    UserLessonProgress,
)
from app.db.session import SessionLocal, engine
from app.main import app
from app.services.recall_grader import GradeResult
from app.services.review_catalog import enrol_user, publish_module


@pytest.mark.asyncio
async def test_note_edit_suspends_many_questions_without_per_item_state_queries(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-many-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        created = await client.post("/api/v1/notes", headers=headers, json={
            "title": "Індекси", "content_markdown": "Індекс прискорює пошук за ключем.",
        })
        assert created.status_code == 200
        note_id = created.json()["id"]
        for index in range(8):
            draft = await client.post(f"/api/v1/notes/{note_id}/recall-drafts/manual",
                                      headers=headers, json={
                "prompt": f"Питання про індекс {index}?",
                "reference": "Індекс потребує оновлення при записі.",
                "rubric": [{"criterion_id": "core", "description": "Згадано оновлення індексу"}],
            })
            assert draft.status_code == 200
            published = await client.post(
                f"/api/v1/notes/recall-drafts/{draft.json()['id']}/publish", headers=headers)
            assert published.status_code == 200

        state_selects: list[str] = []

        def count_state_selects(_connection, _cursor, statement, _parameters, _context, _executemany) -> None:
            lowered = statement.lower()
            if lowered.lstrip().startswith("select") and "from review_states" in lowered:
                state_selects.append(statement)

        event.listen(engine.sync_engine, "before_cursor_execute", count_state_selects)
        try:
            edited = await client.patch(f"/api/v1/notes/{note_id}", headers=headers,
                                        json={"content_markdown": "Оновлена нотатка про індекси."})
        finally:
            event.remove(engine.sync_engine, "before_cursor_execute", count_state_selects)
        assert edited.status_code == 200
        assert len(state_selects) <= 1


@pytest.mark.asyncio
async def test_lesson_linked_note_question_never_enrols_another_user(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-lesson-owner-{uuid.uuid4()}"
    other = f"note-lesson-other-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add_all(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                      is_completed=True, completed_at=datetime.now(UTC))
                   for user_id in (owner, other))
        await db.commit()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "Зміна типу", "lesson_id": "lesson-python-core-1",
            "content_markdown": "int('8') повертає ціле число 8.",
        })).json()
        draft = await client.post(f"/api/v1/notes/{note['id']}/recall-drafts/manual",
                                  headers=headers, json={
            "prompt": "Що поверне int('8') і чому?",
            "reference": "Ціле число 8, бо int перетворює цифровий рядок.",
            "rubric": [{"criterion_id": "value", "description": "Названо ціле число 8"}],
        })
        assert draft.status_code == 200, draft.text
        draft_id = draft.json()["id"]
        published = await client.post(f"/api/v1/notes/recall-drafts/{draft_id}/publish", headers=headers)
        assert published.status_code == 200, published.text
    async with SessionLocal() as db:
        await enrol_user(db, owner)
        await enrol_user(db, other)
        foreign = await db.scalar(select(ReviewState).where(
            ReviewState.user_id == other, ReviewState.objective_id == f"note:{draft_id}"))
        owner_state = await db.scalar(select(ReviewState).where(
            ReviewState.user_id == owner, ReviewState.objective_id == f"note:{draft_id}"))
        assert foreign is None
        assert owner_state is not None
        await db.rollback()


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
        unchanged = await client.patch(f"/api/v1/notes/{note_id}", headers=headers,
                                       json={"title": note["title"],
                                             "content_markdown": note["content_markdown"],
                                             "tags": ["reviewed"]})
        assert unchanged.status_code == 200
        async with SessionLocal() as db:
            state = await db.scalar(select(ReviewState).where(
                ReviewState.user_id == owner, ReviewState.objective_id == f"note:{draft_id}"))
            item = await db.scalar(select(ReviewItemVersion).where(
                ReviewItemVersion.item_id == f"note:{draft_id}"))
            assert state.status == "new" and item.publication_status == "published"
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
        generated = await client.get(f"/api/v1/notes/{note['id']}/recall-drafts/preview",
                                     headers=headers, params={"count": 2})
        assert generated.status_code == 422
        assert generated.json()["detail"]["code"] == "insufficient_material"
        old = await client.post("/api/v1/notes/quiz", headers=headers, json={"note_id": note["id"]})
        assert old.status_code == 410


@pytest.mark.asyncio
async def test_manual_note_question_rejects_whitespace_prompt_and_reference(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-validation-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "Списки", "content_markdown": "append додає елемент",
        })).json()
        for prompt, reference in (("   ", "Відповідь"), ("Питання", "\n\t")):
            invalid = await client.post(f"/api/v1/notes/{note['id']}/recall-drafts/manual",
                                        headers=headers, json={
                "prompt": prompt, "reference": reference,
                "rubric": [{"criterion_id": "core", "description": "Правильна відповідь"}],
            })
            assert invalid.status_code == 422
        listed = await client.get(f"/api/v1/notes/{note['id']}/recall-drafts", headers=headers)
        assert listed.json()["drafts"] == []


@pytest.mark.asyncio
async def test_generated_note_questions_require_real_source_quotes_and_owner_publication(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-generate-{uuid.uuid4()}"
    other = f"note-other-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    other_headers = {"Authorization": f"Bearer {create_access_token(other)}"}
    source = ("Метод append змінює наявний список і додає елемент наприкінці. "
              "Метод sorted повертає новий список, залишаючи початковий без змін.")
    ai_connection = {"api_base_url": "https://example.com/v1", "model": "stub-model",
                     "api_key": "secret-key"}

    async def factual_completion(*_args, **_kwargs):
        return json.dumps({"questions": [
            {"source_excerpt": "Метод append змінює наявний список",
             "prompt": "Що станеться з початковим списком після append(3)?",
             "reference": "Він зміниться: 3 додасться наприкінці.",
             "rubric": [{"criterion_id": "mutation", "description": "Названо зміну початкового списку"}]},
            {"source_excerpt": "Метод sorted повертає новий список",
             "prompt": "Чи змінить sorted(xs) сам список xs?",
             "reference": "Ні, sorted поверне новий список.",
             "rubric": [{"criterion_id": "copy", "description": "Названо новий список"}]},
        ]}, ensure_ascii=False)

    monkeypatch.setattr("app.services.note_recall.request_completion", factual_completion)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "Списки", "content_markdown": source,
        })).json()
        path = f"/api/v1/notes/{note['id']}/recall-drafts/generate"
        preview_path = f"/api/v1/notes/{note['id']}/recall-drafts/preview"
        preview = await client.get(preview_path, headers=headers, params={"count": 2})
        assert preview.status_code == 200 and preview.json()["source"]["content"] == source
        digest = preview.json()["preview_digest"]
        foreign_preview = await client.get(preview_path, headers=other_headers)
        assert foreign_preview.status_code == 404
        denied = await client.post(path, headers=other_headers, json={
            "count": 2, "consent": True, "preview_digest": digest, "ai_connection": ai_connection})
        assert denied.status_code == 404
        generated = await client.post(path, headers=headers, json={
            "count": 2, "consent": True, "preview_digest": digest, "ai_connection": ai_connection})
        assert generated.status_code == 200, generated.text
        drafts = generated.json()["drafts"]
        assert len(drafts) == 2
        assert all(draft["status"] == "draft" and draft["source_excerpt"] in source
                   for draft in drafts)
        async with SessionLocal() as db:
            assert await db.get(LearningObjective, f"note:{drafts[0]['id']}") is None
        published = await client.post(
            f"/api/v1/notes/recall-drafts/{drafts[0]['id']}/publish", headers=headers)
        assert published.status_code == 200, published.text
        async with SessionLocal() as db:
            assert await db.get(LearningObjective, f"note:{drafts[0]['id']}") is not None
            assert await db.get(LearningObjective, f"note:{drafts[1]['id']}") is None

        async def invented_completion(*_args, **_kwargs):
            return json.dumps({"questions": [{
                "source_excerpt": "Метод reverse повертає відсортований список",
                "prompt": "Що станеться після reverse?",
                "reference": "Відсортує список.",
                "rubric": [{"criterion_id": "bad", "description": "Вигаданий результат"}],
            }]}, ensure_ascii=False)

        monkeypatch.setattr("app.services.note_recall.request_completion", invented_completion)
        preview = await client.get(preview_path, headers=headers, params={"count": 1})
        rejected = await client.post(path, headers=headers, json={
            "count": 1, "consent": True, "preview_digest": preview.json()["preview_digest"],
            "ai_connection": ai_connection})
        assert rejected.status_code == 503
        assert rejected.json()["detail"]["code"] == "generation_unavailable"
        visible = await client.get(f"/api/v1/notes/{note['id']}/recall-drafts", headers=headers)
        assert len(visible.json()["drafts"]) == 2


@pytest.mark.asyncio
async def test_note_changed_during_generation_does_not_save_stale_drafts(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-race-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    started = asyncio.Event()
    resume = asyncio.Event()
    original_source = "Метод append змінює наявний список і додає новий елемент наприкінці. " * 2

    async def delayed_completion(*_args, **_kwargs):
        started.set()
        await resume.wait()
        return json.dumps({"questions": [{
            "source_excerpt": "Метод append змінює наявний список",
            "prompt": "Що станеться зі списком після append(3)?",
            "reference": "Список зміниться, новий елемент опиниться наприкінці.",
            "rubric": [{"criterion_id": "mutation", "description": "Згадано зміну списку"}],
        }]}, ensure_ascii=False)

    monkeypatch.setattr("app.services.note_recall.request_completion", delayed_completion)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "Списки", "content_markdown": original_source,
        })).json()
        preview = await client.get(f"/api/v1/notes/{note['id']}/recall-drafts/preview",
                                   headers=headers, params={"count": 1})
        generation = asyncio.create_task(client.post(
            f"/api/v1/notes/{note['id']}/recall-drafts/generate", headers=headers, json={
                "count": 1, "consent": True, "preview_digest": preview.json()["preview_digest"],
                "ai_connection": {"api_base_url": "https://example.com/v1",
                                               "model": "stub-model", "api_key": "secret-key"},
            }))
        try:
            await asyncio.wait_for(started.wait(), timeout=5)
            changed = await client.patch(f"/api/v1/notes/{note['id']}", headers=headers,
                                         json={"content_markdown": "Зовсім інше пояснення про словники."})
            assert changed.status_code == 200, changed.text
        finally:
            resume.set()
        result = await generation
        assert result.status_code == 409, result.text
        assert result.json()["detail"]["code"] == "source_changed"
        listed = await client.get(f"/api/v1/notes/{note['id']}/recall-drafts", headers=headers)
        assert listed.json()["drafts"] == []


@pytest.mark.asyncio
async def test_reconcile_stale_note_question_preserves_old_version(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-reconcile-{uuid.uuid4()}"
    other = f"note-other-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    other_headers = {"Authorization": f"Bearer {create_access_token(other)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        note = (await client.post("/api/v1/notes", headers=headers, json={
            "title": "Списки", "content_markdown": "Метод append додає елемент наприкінці списку.",
        })).json()
        draft = (await client.post(f"/api/v1/notes/{note['id']}/recall-drafts/manual",
                                   headers=headers, json={
            "prompt": "Що робить append(3) зі списком?",
            "reference": "Додає 3 наприкінці.",
            "rubric": [{"criterion_id": "result", "description": "Названо додавання наприкінці"}],
        })).json()
        item_id = f"note:{draft['id']}"
        path = f"/api/v1/notes/{note['id']}/recall-items/{item_id}/reconcile"
        published = await client.post(
            f"/api/v1/notes/recall-drafts/{draft['id']}/publish", headers=headers)
        assert published.status_code == 200
        changed = await client.patch(f"/api/v1/notes/{note['id']}", headers=headers,
                                     json={"content_markdown": "Метод append змінює той самий список, додаючи 3 наприкінці."})
        assert changed.status_code == 200
        listed = await client.get(f"/api/v1/notes/{note['id']}/recall-drafts", headers=headers)
        assert listed.status_code == 200
        current_revision = listed.json()["source_revision"]
        assert current_revision != draft["source_revision"]
        body = {"source_revision": current_revision,
                "prompt": "Як append(3) змінить початковий список?",
                "reference": "Він змінить його, додавши 3 наприкінці.",
                "rubric": [{"criterion_id": "mutation", "description": "Названо зміну початкового списку"}]}
        foreign = await client.post(path, headers=other_headers, json=body)
        assert foreign.status_code == 404
        stale_request = await client.post(path, headers=headers,
                                          json={**body, "source_revision": draft["source_revision"]})
        assert stale_request.status_code == 409
        assert stale_request.json()["detail"]["code"] == "source_changed"
        candidates = await asyncio.gather(
            client.post(path, headers=headers, json=body),
            client.post(path, headers=headers, json=body),
        )
        assert sorted(result.status_code for result in candidates) == [200, 409]
        reconciled = next(result for result in candidates if result.status_code == 200)
        assert reconciled.status_code == 200, reconciled.text
        assert reconciled.json()["item_id"] == item_id
        assert reconciled.json()["version"] == 2
        repeated = await client.post(path, headers=headers, json=body)
        assert repeated.status_code == 409
        assert repeated.json()["detail"]["code"] == "item_not_stale"
        async with SessionLocal() as db:
            versions = list((await db.scalars(select(ReviewItemVersion).where(
                ReviewItemVersion.item_id == item_id
            ).order_by(ReviewItemVersion.version))).all())
            assert [(item.version, item.publication_status) for item in versions] == [
                (1, "suspended"), (2, "published")]
            assert versions[0].reference_answer == "Додає 3 наприкінці."
            assert versions[1].reference_answer == body["reference"]
            state = await db.scalar(select(ReviewState).where(
                ReviewState.user_id == owner, ReviewState.objective_id == item_id))
            assert state is not None and state.status == "new"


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
                  "ai_consent": True,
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
