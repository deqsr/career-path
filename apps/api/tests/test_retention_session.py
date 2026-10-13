from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
import yaml
from sqlalchemy import select

from app.core.config import get_settings
from app.db.models import ReviewItemVersion, UserLessonProgress
from app.db.session import SessionLocal
from app.services import review_catalog
from app.services.review_catalog import enrol_user, publish_module
from app.services.review_session import Candidate, _eligible_items, can_retry, plan_daily

NOW = datetime(2026, 10, 12, 12, tzinfo=UTC)


def candidate(index: int, *, age_days: int = 1, status: str = "scheduled",
              seconds: int = 60, kind: str = "choice", missed: int = 0,
              failures: int = 0) -> Candidate:
    return Candidate(
        state_id=f"state-{index}", objective_id=f"objective-{index}",
        item_id=f"item-{index}", item_version=1,
        due_at=NOW - timedelta(days=age_days), status=status,
        consecutive_failures=failures, missed_selection_count=missed,
        kind=kind, estimated_seconds=seconds,
    )


def test_budget_count_new_and_code_caps() -> None:
    candidates = [candidate(i, status="new", kind="code" if i % 2 else "choice") for i in range(20)]
    route = plan_daily(candidates, NOW, 600)
    assert route.predicted_seconds <= 600
    assert len(route.steps) <= 2
    assert sum(step.kind == "code" for step in route.steps) <= 1


def test_overdue_older_than_week_excludes_new() -> None:
    route = plan_daily([candidate(1, age_days=8), candidate(2, status="new")], NOW, 900)
    assert [step.objective_id for step in route.steps] == ["objective-1"]


def test_priority_and_stable_tie() -> None:
    route = plan_daily([
        candidate(3, age_days=1), candidate(2, age_days=1, failures=1),
        candidate(1, age_days=1, missed=3),
    ], NOW, 900)
    assert [step.objective_id for step in route.steps] == [
        "objective-1", "objective-2", "objective-3"
    ]


def test_retry_requires_two_other_finished_steps_and_max_two() -> None:
    assert not can_retry("original", ["other-1"], 0)
    assert can_retry("original", ["other-1", "other-2"], 1)
    assert not can_retry("original", ["other-1", "other-2"], 2)


@pytest.mark.asyncio
async def test_practice_only_code_is_excluded_from_daily_route(tmp_path, monkeypatch) -> None:
    user_id = str(uuid4())
    source = yaml.safe_load((review_catalog.REVIEW_DIR / "python-core.yaml").read_text(encoding="utf-8"))
    for item in source["items"]:
        if item["source_id"] == "lesson-python-core-5":
            item["publication_status"] = "published"
    (tmp_path / "python-core.yaml").write_text(yaml.safe_dump(source, allow_unicode=True), encoding="utf-8")
    monkeypatch.setattr(review_catalog, "REVIEW_DIR", tmp_path)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={5})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-5",
                                  is_completed=True, completed_at=NOW))
        await db.commit()
        await enrol_user(db, user_id, NOW)
        items = list((await db.scalars(select(ReviewItemVersion).where(
            ReviewItemVersion.objective_id == "pc-5-comprehension"
        ))).all())
        for item in items:
            if not item.practice_only:
                item.publication_status = "retired"
        await db.commit()
        daily = await _eligible_items(db, user_id, NOW)
        practice = await _eligible_items(db, user_id, NOW, include_practice_only=True)
        assert not any(item.objective_id == "pc-5-comprehension" for item in daily)
        assert any(item.item_id == "pc-5-comprehension-c" for item in practice)
        monkeypatch.setattr(get_settings(), "retention_code_enabled", False)
        unavailable = await _eligible_items(db, user_id, NOW, include_practice_only=True)
        assert not any(item.kind == "code" for item in unavailable)
