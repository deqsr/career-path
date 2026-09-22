from dataclasses import dataclass
from datetime import UTC, datetime, timedelta


@dataclass(frozen=True)
class ReviewSchedule:
    ease_factor: float
    interval_days: int
    repetitions: int
    due_at: datetime


def schedule_review(
    quality: int, ease_factor: float, interval_days: int, repetitions: int
) -> ReviewSchedule:
    """SM-2 update. quality is 0–5; 3+ means recalled successfully."""
    safe_quality = min(5, max(0, quality))
    next_ease = max(
        1.3, ease_factor + (0.1 - (5 - safe_quality) * (0.08 + (5 - safe_quality) * 0.02))
    )
    if safe_quality < 3:
        next_interval, next_repetitions = 1, 0
    elif repetitions == 0:
        next_interval, next_repetitions = 1, 1
    elif repetitions == 1:
        next_interval, next_repetitions = 6, 2
    else:
        next_interval, next_repetitions = max(1, round(interval_days * next_ease)), repetitions + 1
    return ReviewSchedule(
        ease_factor=round(next_ease, 2),
        interval_days=next_interval,
        repetitions=next_repetitions,
        due_at=datetime.now(UTC) + timedelta(days=next_interval),
    )
