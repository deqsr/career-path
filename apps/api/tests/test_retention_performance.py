"""Load checks use the isolated pytest database, never the owner's career.db."""

from datetime import UTC, datetime, timedelta
from statistics import quantiles
from time import perf_counter
from uuid import uuid4

import pytest
import pytest_asyncio
from sqlalchemy import func, insert, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.content.seed import seed_if_empty
from app.db.base import Base
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    ReviewEvent,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    UserLessonProgress,
)
from app.services.review_session import retention_home, snapshot, start_daily


@pytest_asyncio.fixture
async def performance_sessions(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{(tmp_path / 'load.db').as_posix()}")
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        async with sessions() as db:
            await seed_if_empty(db)
        yield sessions
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_daily_start_and_resume_with_1000_items_and_10000_logs(
    performance_sessions, record_property,
) -> None:
    now = datetime(2026, 10, 17, 12, tzinfo=UTC)
    user_id = str(uuid4())
    prefix = uuid4().hex[:12]
    lesson_id = "lesson-python-core-1"
    objectives = []
    items = []
    states = []
    for index in range(1000):
        objective_id = f"load-{prefix}-{index}"
        state_id = str(uuid4())
        objectives.append({
            "id": objective_id,
            "lesson_id": lesson_id,
            "title": f"Load objective {index}",
            "priority": 1,
            "prerequisite_lesson_ids": [lesson_id],
            "content_revision": 1,
        })
        items.append({
            "id": str(uuid4()),
            "item_id": f"load-{prefix}-{index}-a",
            "version": 1,
            "objective_id": objective_id,
            "kind": "choice",
            "variant_family_id": objective_id,
            "prompt_markdown": f"Choose load answer {index}",
            "response_spec": {"options": [{"option_id": "yes", "text": "Yes"},
                                          {"option_id": "no", "text": "No"}],
                              "correct_option_id": "yes"},
            "rubric": [{"criterion_id": "choice", "description": "Selects yes"}],
            "reference_answer": "Yes",
            "explanation": "Yes is the reference answer.",
            "misconceptions": [],
            "required_lesson_ids": [lesson_id],
            "estimated_seconds": 30,
            "practice_only": False,
            "publication_status": "published",
            "semantic_hash": f"load-{prefix}-{index}",
            "source_type": "lesson",
            "source_id": lesson_id,
        })
        states.append({
            "id": state_id,
            "user_id": user_id,
            "objective_id": objective_id,
            "active_content_revision": 1,
            "due_at": now - timedelta(days=1),
            "due_cycle": str(uuid4()),
            "ease_factor": 2.5,
            "interval_days": 1,
            "repetitions": 1,
            "lapses": 0,
            "consecutive_failures": 0,
            "missed_selection_count": 0,
            "status": "scheduled",
            "origin": "native",
        })

    async with performance_sessions() as db:
        await db.execute(insert(LearningObjective), objectives)
        await db.execute(insert(ReviewItemVersion), items)
        await db.execute(insert(ReviewState), states)
        db.add(UserLessonProgress(user_id=user_id, lesson_id=lesson_id,
                                  is_completed=True, completed_at=now))
        if await db.get(CatalogLessonPublication, lesson_id) is None:
            db.add(CatalogLessonPublication(lesson_id=lesson_id, catalog_revision=1,
                                            editorial_status="published", published_at=now))
        await db.execute(insert(ReviewEvent), [
            {"id": str(uuid4()), "user_id": user_id, "state_id": states[0]["id"],
             "event_type": "load_history", "details": {},
             "occurred_at": now - timedelta(days=2)}
            for _ in range(10000)
        ])
        await db.commit()

        home_samples = []
        for _ in range(20):
            start = perf_counter()
            home = await retention_home(db, user_id, now)
            home_samples.append(perf_counter() - start)
            assert home["due_count"] == 1000
        home_p95 = quantiles(home_samples, n=20)[18]
        record_property("home_p95_seconds", round(home_p95, 3))
        assert home_p95 <= 2, f"home p95 took {home_p95:.3f}s"

        start_samples = []
        resume_samples = []
        previous_session_id = None
        for day in range(20):
            if previous_session_id is not None:
                previous_session = await db.get(ReviewSession, previous_session_id)
                previous_session.status = "abandoned"
                await db.commit()
            sample_now = now + timedelta(days=day)
            start = perf_counter()
            current, created = await start_daily(db, user_id, 600, sample_now)
            start_samples.append(perf_counter() - start)
            assert created and current["id"]
            previous_session_id = current["id"]
            start = perf_counter()
            await snapshot(db, user_id, current["id"])
            resume_samples.append(perf_counter() - start)
        start_p95 = quantiles(start_samples, n=20)[18]
        resume_p95 = quantiles(resume_samples, n=20)[18]
        record_property("start_p95_seconds", round(start_p95, 3))
        record_property("resume_p95_seconds", round(resume_p95, 3))
        assert start_p95 <= 2, f"start p95 took {start_p95:.3f}s"
        assert resume_p95 <= 2, f"resume p95 took {resume_p95:.3f}s"

        last_session = await db.get(ReviewSession, previous_session_id)
        last_session.status = "abandoned"
        await db.commit()
        _, created_again = await start_daily(db, user_id, 600, sample_now + timedelta(minutes=1))
        assert created_again
        event_counts = (await db.execute(select(ReviewEvent.state_id, func.count()).where(
            ReviewEvent.user_id == user_id,
            ReviewEvent.event_type == "selection_deferred",
            ReviewEvent.occurred_at >= sample_now,
            ReviewEvent.occurred_at < sample_now + timedelta(days=1),
        ).group_by(ReviewEvent.state_id))).all()
        assert len(event_counts) >= 1000 - current["initial_count"]
        assert all(count == 1 for _, count in event_counts)
