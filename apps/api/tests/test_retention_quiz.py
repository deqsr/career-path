import asyncio
import uuid
from datetime import UTC, datetime

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event, func, select

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    QuizRun,
    RetentionAttempt,
    ReviewItemVersion,
    UserLessonProgress,
)
from app.db.session import SessionLocal, engine
from app.main import app
from app.services.review_catalog import enrol_user, publish_module
from app.services.review_session import retention_home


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
        foreign_submit = await client.post(path,
                                           headers={"Authorization": f"Bearer {create_access_token(other)}"},
                                           json={"answers": [{"item_id": first["item_id"], "option_id": correct_id}]})
        assert foreign_submit.status_code == 404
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


@pytest.mark.asyncio
async def test_legacy_module_quiz_submit_is_blocked_in_retention_mode(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"quiz-legacy-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/api/v1/assessment/nodes/python-core/quiz", headers=headers,
                                     json={"answers": [{"question_id": "any", "selected_index": 0}]})
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "legacy_quiz_unavailable"


@pytest.mark.asyncio
async def test_ten_question_quiz_does_not_fetch_items_one_by_one(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"quiz-load-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers=set(range(1, 10)))
        db.add_all(UserLessonProgress(user_id=user_id, lesson_id=f"lesson-python-core-{number}",
                                      is_completed=True, completed_at=datetime.now(UTC))
                   for number in range(1, 10))
        await db.commit()
    item_selects: list[str] = []

    def record_item_select(_connection, _cursor, statement, _parameters, _context, _executemany):
        if "from review_item_versions" in statement.lower():
            item_selects.append(statement)

    event.listen(engine.sync_engine, "before_cursor_execute", record_item_select)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            started = await client.post("/api/v1/assessment/retention/modules/python-core/quiz",
                                        headers=headers)
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", record_item_select)
    assert started.status_code == 200, started.text
    assert started.json()["assigned_count"] == 10
    assert len(item_selects) <= 2, f"item lookups: {len(item_selects)}"
    item_selects.clear()
    event.listen(engine.sync_engine, "before_cursor_execute", record_item_select)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            submitted = await client.post(
                f"/api/v1/assessment/retention/quizzes/{started.json()['id']}/submit",
                headers=headers, json={"answers": []},
            )
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", record_item_select)
    assert submitted.status_code == 200, submitted.text
    assert len(item_selects) <= 2, f"submit item lookups: {len(item_selects)}"


@pytest.mark.asyncio
async def test_parallel_quiz_submit_does_not_duplicate_attempts(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"quiz-parallel-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        started = await client.post("/api/v1/assessment/retention/modules/python-core/quiz", headers=headers)
        assert started.status_code == 200
        run = started.json()
        path = f"/api/v1/assessment/retention/quizzes/{run['id']}/submit"
        responses = await asyncio.gather(
            client.post(path, headers=headers, json={"answers": []}),
            client.post(path, headers=headers, json={"answers": []}),
            return_exceptions=True,
        )
    assert all(not isinstance(response, BaseException) for response in responses), responses
    assert all(response.status_code in (200, 409) for response in responses)
    async with SessionLocal() as db:
        stored = await db.get(QuizRun, run["id"])
        count = await db.scalar(select(func.count(RetentionAttempt.id)).where(
            RetentionAttempt.session_id == stored.session_id))
    assert count == run["assigned_count"]


@pytest.mark.asyncio
async def test_withdrawn_lesson_is_not_issued_in_quiz_or_daily_review(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"quiz-withdrawn-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
        await enrol_user(db, user_id)
        publication = await db.get(CatalogLessonPublication, "lesson-python-core-1")
        original_status = publication.editorial_status
        publication.editorial_status = "quarantined"
        await db.commit()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            home = await client.get("/api/v1/retention/home", headers=headers)
            quiz = await client.post("/api/v1/assessment/retention/modules/python-core/quiz", headers=headers)
            daily = await client.post("/api/v1/retention/sessions", headers=headers,
                                      json={"mode": "daily", "budget_seconds": 600})
        assert home.status_code == 200
        assert home.json()["quiz_modules"] == []
        assert home.json()["due_count"] == home.json()["new_count"] == 0
        assert quiz.status_code == 409
        assert daily.status_code == 409
    finally:
        async with SessionLocal() as db:
            publication = await db.get(CatalogLessonPublication, "lesson-python-core-1")
            publication.editorial_status = original_status
            await db.commit()


@pytest.mark.asyncio
async def test_home_quiz_count_excludes_items_with_unlearned_prerequisites() -> None:
    user_id = f"quiz-prerequisites-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.flush()
        before = await retention_home(db, user_id)
        assert before["quiz_modules"][0]["question_count"] == 1
        items = list((await db.scalars(select(ReviewItemVersion).join(
            LearningObjective, ReviewItemVersion.objective_id == LearningObjective.id,
        ).where(LearningObjective.lesson_id == "lesson-python-core-1",
                ReviewItemVersion.kind == "choice"))).all())
        assert len(items) == 2
        for item in items:
            item.required_lesson_ids = ["lesson-python-core-1", "lesson-python-core-2"]
        await db.flush()
        after = await retention_home(db, user_id)
        assert after["quiz_modules"] == []
        await db.rollback()
