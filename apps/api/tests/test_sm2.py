from app.services.sm2 import schedule_review


def test_first_success_schedules_next_day() -> None:
    schedule = schedule_review(quality=4, ease_factor=2.5, interval_days=0, repetitions=0)
    assert schedule.repetitions == 1
    assert schedule.interval_days == 1
    assert schedule.ease_factor >= 1.3


def test_failed_recall_resets_repetitions() -> None:
    schedule = schedule_review(quality=2, ease_factor=2.5, interval_days=20, repetitions=4)
    assert schedule.repetitions == 0
    assert schedule.interval_days == 1
