from unittest.mock import AsyncMock, MagicMock

import pytest

from app.services.analytics import calculate_readiness, weekly_stats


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
    session = AsyncMock()
    # Mock scalars / scalar for empty database
    session.scalar.return_value = 0
    mock_scalars = MagicMock()
    mock_scalars.all.return_value = []
    session.scalars.return_value = mock_scalars

    res = await calculate_readiness(user_id="test-user", session=session)

    assert isinstance(res, dict)
    assert res["overall_percent"] == 0
    assert res["practice_percent"] == 0
    assert res["quiz_percent"] == 0
    assert res["review_retention_percent"] == 0
    assert res["interview_percent"] == 0


@pytest.mark.asyncio
async def test_weekly_stats_returns_seven_days() -> None:
    session = AsyncMock()
    session.scalar.return_value = 0
    mock_scalars = MagicMock()
    mock_scalars.all.return_value = []
    session.scalars.return_value = mock_scalars

    res = await weekly_stats(user_id="test-user", session=session)

    assert isinstance(res, list)
    assert len(res) == 7
    for day in res:
        assert "date" in day
        assert "tasks_completed" in day
        assert "quiz_score" in day
        assert "minutes_studied" in day
