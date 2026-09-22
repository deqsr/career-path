from app.services.sm2 import schedule_review


def test_first_success_schedules_next_day() -> None:
    schedule = schedule_review(quality=4, ease_factor=2.5, interval_days=0, repetitions=0)
    assert schedule.repetitions == 1
    assert schedule.interval_days == 1
    assert schedule.ease_factor >= 1.3
    assert schedule.lapsed is False


def test_second_success_schedules_six_days_with_fuzz() -> None:
    schedule = schedule_review(quality=4, ease_factor=2.5, interval_days=1, repetitions=1)
    assert schedule.repetitions == 2
    # 6 days with ±5% fuzz is in [5, 7]
    assert 5 <= schedule.interval_days <= 7
    assert schedule.lapsed is False


def test_third_success_scales_by_ease_factor() -> None:
    schedule = schedule_review(quality=5, ease_factor=2.5, interval_days=6, repetitions=2)
    assert schedule.repetitions == 3
    # 6 * 2.6 = 15.6, fuzzed ±5% => roughly [14, 17]
    assert 13 <= schedule.interval_days <= 18
    assert schedule.ease_factor == 2.6
    assert schedule.lapsed is False


def test_failed_recall_resets_repetitions_and_sets_lapsed() -> None:
    schedule = schedule_review(quality=2, ease_factor=2.5, interval_days=20, repetitions=4)
    assert schedule.repetitions == 0
    assert schedule.interval_days == 1
    assert schedule.lapsed is True


def test_ease_factor_cannot_drop_below_min() -> None:
    # Multiple failures
    schedule = schedule_review(quality=0, ease_factor=1.3, interval_days=1, repetitions=0)
    assert schedule.ease_factor == 1.3
    assert schedule.lapsed is True


def test_quality_clamping() -> None:
    # Negative quality clamps to 0
    sched_neg = schedule_review(quality=-5, ease_factor=2.0, interval_days=5, repetitions=2)
    assert sched_neg.repetitions == 0
    assert sched_neg.lapsed is True

    # High quality clamps to 5
    sched_high = schedule_review(quality=99, ease_factor=2.0, interval_days=0, repetitions=0)
    assert sched_high.repetitions == 1
    assert sched_high.ease_factor == 2.1
