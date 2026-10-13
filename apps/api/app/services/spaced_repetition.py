from dataclasses import dataclass
from datetime import UTC, datetime, timedelta


@dataclass(frozen=True)
class CognitiveSchedule:
    ease_factor: float
    interval_days: int
    repetitions: int
    lapses: int
    due_at: datetime
    relearn_in_session: bool


def calculate_schedule(
    rating: int,
    ease_factor: float = 2.5,
    interval_days: int = 0,
    repetitions: int = 0,
    lapses: int = 0,
    session_failures: int = 0,
    now: datetime | None = None,
) -> CognitiveSchedule:
    """Calculates updated spaced repetition interval and ease based on a 4-tier cognitive scale.

    Ratings:
      1: Again (Total recall failure / lapse)
      2: Hard (Struggled recall / partial)
      3: Good (Accurate recall with expected effort)
      4: Easy (Immediate, effortless recall)
    """
    safe_rating = min(4, max(1, int(rating)))
    safe_ease = min(3.0, max(1.3, float(ease_factor if ease_factor is not None else 2.5)))
    safe_interval = max(0, int(interval_days if interval_days is not None else 0))
    safe_repetitions = max(0, int(repetitions if repetitions is not None else 0))
    safe_lapses = max(0, int(lapses if lapses is not None else 0))

    now = now or datetime.now(UTC)

    if safe_rating == 1:  # Again
        # Relearn in session if under safety cap (3 attempts per card)
        relearn = session_failures < 2
        next_ease = max(1.3, safe_ease - 0.20)
        next_interval = 1
        next_repetitions = 0
        next_lapses = safe_lapses + 1
        due_at = now + timedelta(days=1)
    elif safe_rating == 2:  # Hard
        relearn = False
        next_ease = max(1.3, safe_ease - 0.15)
        next_interval = max(1, round(max(1, safe_interval) * 1.2))
        next_repetitions = safe_repetitions + 1
        next_lapses = safe_lapses
        due_at = now + timedelta(days=next_interval)
    elif safe_rating == 3:  # Good
        relearn = False
        next_ease = safe_ease
        next_repetitions = safe_repetitions + 1
        next_lapses = safe_lapses
        if safe_repetitions == 0:
            next_interval = 1
        elif safe_repetitions == 1:
            next_interval = 3
        else:
            next_interval = max(1, round(safe_interval * safe_ease))
        due_at = now + timedelta(days=next_interval)
    else:  # Easy (4)
        relearn = False
        next_ease = min(3.0, safe_ease + 0.15)
        next_repetitions = safe_repetitions + 1
        next_lapses = safe_lapses
        if safe_repetitions == 0:
            next_interval = 3
        elif safe_repetitions == 1:
            next_interval = 6
        else:
            next_interval = max(1, round(safe_interval * safe_ease * 1.3))
        due_at = now + timedelta(days=next_interval)

    return CognitiveSchedule(
        ease_factor=round(next_ease, 2),
        interval_days=next_interval,
        repetitions=next_repetitions,
        lapses=next_lapses,
        due_at=due_at,
        relearn_in_session=relearn,
    )
