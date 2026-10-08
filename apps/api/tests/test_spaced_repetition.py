import pytest
from datetime import UTC, datetime

from app.services.spaced_repetition import calculate_schedule


def test_schedule_again_failure_lapses():
    schedule = calculate_schedule(
        rating=1,
        ease_factor=2.5,
        interval_days=10,
        repetitions=3,
        lapses=0,
        session_failures=0,
    )
    assert schedule.interval_days == 1
    assert schedule.repetitions == 0
    assert schedule.lapses == 1
    assert schedule.ease_factor == 2.3  # penalized
    assert schedule.relearn_in_session is True


def test_schedule_again_safety_cap():
    # If failed 2+ times in the same session, stop cycling in session
    schedule = calculate_schedule(
        rating=1,
        ease_factor=2.5,
        interval_days=1,
        repetitions=0,
        lapses=2,
        session_failures=2,
    )
    assert schedule.relearn_in_session is False


def test_schedule_hard():
    schedule = calculate_schedule(
        rating=2,
        ease_factor=2.5,
        interval_days=5,
        repetitions=2,
        lapses=0,
    )
    assert schedule.interval_days == 6  # 5 * 1.2
    assert schedule.repetitions == 3
    assert schedule.ease_factor == 2.35  # 2.5 - 0.15
    assert schedule.relearn_in_session is False


def test_schedule_good():
    # First good rating
    sched1 = calculate_schedule(rating=3, ease_factor=2.5, repetitions=0)
    assert sched1.interval_days == 1
    assert sched1.repetitions == 1
    assert sched1.ease_factor == 2.5

    # Second good rating
    sched2 = calculate_schedule(rating=3, ease_factor=2.5, interval_days=1, repetitions=1)
    assert sched2.interval_days == 3
    assert sched2.repetitions == 2

    # Subsequent good rating
    sched3 = calculate_schedule(rating=3, ease_factor=2.5, interval_days=3, repetitions=2)
    assert sched3.interval_days == 8  # round(3 * 2.5) = 8
    assert sched3.repetitions == 3


def test_schedule_easy():
    sched = calculate_schedule(rating=4, ease_factor=2.5, repetitions=0)
    assert sched.interval_days == 3
    assert sched.repetitions == 1
    assert sched.ease_factor == 2.65  # 2.5 + 0.15
    assert sched.relearn_in_session is False


def test_ease_factor_floor():
    sched = calculate_schedule(rating=1, ease_factor=1.35)
    assert sched.ease_factor == 1.3  # clamped to minimum 1.3


@pytest.mark.asyncio
async def test_review_endpoints():
    from httpx import ASGITransport, AsyncClient
    from app.core.security import create_access_token
    from app.db.base import Base
    from app.db.ensure_schema import ensure_schema
    from app.db.session import engine
    from app.main import app

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(ensure_schema)

    token = create_access_token("test-user-srs")
    headers = {"Authorization": f"Bearer {token}"}
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Test get session
        res_session = await client.get("/api/v1/review/session", headers=headers)
        assert res_session.status_code == 200
        data = res_session.json()
        assert "cards" in data
        assert "total_due" in data

        # 2. Test get stats
        res_stats = await client.get("/api/v1/review/stats", headers=headers)
        assert res_stats.status_code == 200
        stats = res_stats.json()
        assert "total_cards" in stats
        assert "retention_rate" in stats
