import pytest

from app.services.xp import calculate_level, get_xp_profile_data, xp_for_level


@pytest.mark.parametrize("level", range(2, 30))
def test_level_boundaries_match_thresholds(level: int) -> None:
    assert calculate_level(xp_for_level(level)) == level
    assert calculate_level(xp_for_level(level) - 1) == level - 1


@pytest.mark.parametrize("xp", [-5, 0])
def test_non_positive_xp_is_level_one(xp: int) -> None:
    assert calculate_level(xp) == 1


def test_profile_data_progress_stays_in_bounds() -> None:
    for xp in range(0, 3000, 7):
        data = get_xp_profile_data(xp)
        assert data["base_xp"] <= xp < data["next_level_xp"]
        assert 0 <= data["progress_percent"] < 100
