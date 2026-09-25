import random
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta


@dataclass(frozen=True)
class ReviewSchedule:
    ease_factor: float
    interval_days: int
    repetitions: int
    due_at: datetime
    lapsed: bool


def schedule_review(
    quality: int,
    ease_factor: float | None = 2.5,
    interval_days: int | None = 0,
    repetitions: int | None = 0,
) -> ReviewSchedule:
    """SM-2 update. quality is 0–5; 3+ means recalled successfully."""
    safe_quality = min(5, max(0, quality))
    safe_ease = 2.5 if ease_factor is None else float(ease_factor)
    safe_interval = 0 if interval_days is None else int(interval_days)
    safe_repetitions = 0 if repetitions is None else int(repetitions)

    next_ease = max(
        1.3, safe_ease + (0.1 - (5 - safe_quality) * (0.08 + (5 - safe_quality) * 0.02))
    )
    lapsed = False
    if safe_quality < 3:
        next_interval, next_repetitions = 1, 0
        lapsed = True
    elif safe_repetitions == 0:
        next_interval, next_repetitions = 1, 1
    elif safe_repetitions == 1:
        next_interval, next_repetitions = 6, 2
    else:
        next_interval, next_repetitions = max(1, round(safe_interval * next_ease)), safe_repetitions + 1

    if next_interval >= 4:
        # Fuzzing: ±5% random jitter to prevent card avalanches
        jitter = next_interval * 0.05
        fuzz = random.uniform(-jitter, jitter)
        next_interval = max(4, round(next_interval + fuzz))

    return ReviewSchedule(
        ease_factor=round(next_ease, 2),
        interval_days=next_interval,
        repetitions=next_repetitions,
        due_at=datetime.now(UTC) + timedelta(days=next_interval),
        lapsed=lapsed,
    )
