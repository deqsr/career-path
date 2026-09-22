from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status

_hits: dict[str, deque[datetime]] = defaultdict(deque)


def enforce_rate_limit(key: str, maximum: int, window_seconds: int) -> None:
    """Small local guard. A production deployment must also enforce a shared edge limit."""
    now = datetime.now(UTC)
    cutoff = now - timedelta(seconds=window_seconds)
    bucket = _hits[key]
    while bucket and bucket[0] < cutoff:
        bucket.popleft()
    if len(bucket) >= maximum:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Забагато запитів. Спробуйте пізніше.",
        )
    bucket.append(now)
