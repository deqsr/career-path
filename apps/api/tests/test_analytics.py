from datetime import UTC, datetime
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import QuizAttempt, ReviewCard, RoadmapNode, User
from app.db.session import SessionLocal, engine
from app.main import app
from app.services.analytics import calculate_readiness, module_progress, weekly_stats


def test_readiness_calculation_formula() -> None:
    # 40% Practice, 30% Quizzes, 20% Review, 10% Interview
    practice = 80
    quiz = 90
    review = 70
    interview = 50

    expected = round((0.40 * practice) + (0.30 * quiz) + (0.20 * review) + (0.10 * interview))
    assert expected == round(32 + 27 + 14 + 5) == 78


@pytest.mark.asyncio
async def test_calculate_readiness_empty_state() -> None:
    async with SessionLocal() as session:
        res = await calculate_readiness(user_id=str(uuid4()), session=session)

    assert isinstance(res, dict)
    assert res["overall_percent"] == 0
    assert res["practice_percent"] == 0
    assert res["quiz_percent"] == 0
    assert res["review_retention_percent"] == 0
    assert res["interview_percent"] == 0


@pytest.mark.asyncio
async def test_weekly_stats_returns_seven_days() -> None:
    async with SessionLocal() as session:
        res = await weekly_stats(user_id=str(uuid4()), session=session)

    assert isinstance(res, list)
    assert len(res) == 7
    for day in res:
        assert "date" in day
        assert "tasks_completed" in day
        assert "quiz_score" in day
        assert "minutes_studied" in day


@pytest.mark.asyncio
async def test_fractional_quiz_score_is_reported_as_percent() -> None:
    user_id = str(uuid4())
    async with SessionLocal() as session:
        node = await session.get(RoadmapNode, "python-core")
        assert node is not None
        session.add(QuizAttempt(user_id=user_id, node_id=node.id, score=0.8, answers={}, created_at=datetime.now(UTC)))
        await session.flush()

        readiness = await calculate_readiness(user_id, session)
        week = await weekly_stats(user_id, session)
        modules = await module_progress(user_id, session)

        assert readiness["quiz_percent"] == 40  # half quiz result, half incomplete lessons
        assert week[-1]["quiz_score"] == 80
        module = next(item for item in modules if item["node_id"] == node.id)
        assert module["quiz_best_score"] == 80
        assert module["mastery_percent"] == 32  # 40% weight of 80% quiz
        await session.rollback()


@pytest.mark.asyncio
async def test_analytics_query_count_does_not_grow_with_days_or_modules() -> None:
    statements: list[str] = []

    def count_selects(_connection, _cursor, statement, _parameters, _context, _executemany) -> None:
        if statement.lstrip().lower().startswith("select"):
            statements.append(statement)

    event.listen(engine.sync_engine, "before_cursor_execute", count_selects)
    try:
        async with SessionLocal() as session:
            user_id = str(uuid4())
            await weekly_stats(user_id, session)
            assert len(statements) == 3

            statements.clear()
            await module_progress(user_id, session)
            assert len(statements) == 4

            statements.clear()
            await calculate_readiness(user_id, session)
            assert len(statements) <= 12
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", count_selects)


@pytest.mark.asyncio
async def test_canonical_dashboard_does_not_compute_or_expose_legacy_readiness(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = str(uuid4())
    async with SessionLocal() as session:
        session.add(QuizAttempt(user_id=user_id, node_id="python-core", score=1.0, answers={}))
        session.add(ReviewCard(user_id=user_id, source_id=f"legacy-{uuid4()}",
                               prompt="Старе питання", due_at=datetime.now(UTC)))
        await session.commit()
    statements: list[str] = []

    def record_select(_connection, _cursor, statement, _parameters, _context, _executemany) -> None:
        if statement.lstrip().lower().startswith("select"):
            statements.append(statement.lower())

    event.listen(engine.sync_engine, "before_cursor_execute", record_select)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/v1/dashboard", headers={
                "Authorization": f"Bearer {create_access_token(user_id)}",
            })
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", record_select)
    assert response.status_code == 200
    result = response.json()
    assert result["readiness_percent"] is None
    assert result["quiz_average_percent"] is None
    assert result["reviews_due"] is None
    assert not any("from quiz_attempts" in statement for statement in statements)
    assert not any("from review_cards" in statement for statement in statements)


@pytest.mark.asyncio
async def test_legacy_dashboard_keeps_existing_readiness(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", False)
    user_id = str(uuid4())
    async with SessionLocal() as session:
        session.add(QuizAttempt(user_id=user_id, node_id="python-core", score=0.8, answers={}))
        session.add(ReviewCard(user_id=user_id, source_id=f"legacy-{uuid4()}",
                               prompt="Старе питання", due_at=datetime.now(UTC)))
        await session.commit()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/dashboard", headers={
            "Authorization": f"Bearer {create_access_token(user_id)}",
        })

    assert response.status_code == 200
    result = response.json()
    assert isinstance(result["readiness_percent"], int)
    assert result["quiz_average_percent"] == 80
    assert result["reviews_due"] == 1


@pytest.mark.asyncio
async def test_canonical_profile_skips_legacy_readiness(monkeypatch) -> None:
    from app.api.routes import profile as profile_routes

    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    calculate = AsyncMock(side_effect=AssertionError("legacy readiness should not run"))
    monkeypatch.setattr(profile_routes, "calculate_readiness", calculate)
    user_id = str(uuid4())
    async with SessionLocal() as session:
        session.add(User(id=user_id, email=f"{user_id}@example.test", password_hash="unused"))
        await session.commit()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/profile", headers={
            "Authorization": f"Bearer {create_access_token(user_id)}",
        })

    assert response.status_code == 200
    assert response.json()["stats"]["readiness_percent"] is None
    calculate.assert_not_awaited()


@pytest.mark.asyncio
async def test_canonical_mentor_skips_legacy_readiness(monkeypatch) -> None:
    from app.api.routes import mentor as mentor_routes

    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    calculate = AsyncMock(side_effect=AssertionError("legacy readiness should not run"))
    answer = AsyncMock(return_value={"content": "Спробуй інший приклад", "model": "test"})
    monkeypatch.setattr(mentor_routes, "calculate_readiness", calculate)
    monkeypatch.setattr(mentor_routes, "retrieve_context", AsyncMock(return_value=[]))
    monkeypatch.setattr(mentor_routes, "ask_mentor", answer)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/api/v1/mentor/message", json={
            "message": "Допоможи з прикладом", "node_id": "python-core",
        }, headers={"Authorization": f"Bearer {create_access_token(str(uuid4()))}"})

    assert response.status_code == 200
    calculate.assert_not_awaited()
    assert answer.await_args.kwargs["student_profile"] == {"current_module_id": "python-core"}
