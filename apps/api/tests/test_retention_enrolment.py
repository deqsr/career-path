from datetime import UTC, datetime
from pathlib import Path

import yaml

import pytest
from sqlalchemy import select

from app.db.models import ReviewState, UserLessonProgress
from app.db.session import SessionLocal
from app.services.review_catalog import enrol_user, publish_module


@pytest.mark.asyncio
async def test_enrolment_needs_exact_completed_lesson() -> None:
    user_id = "retention-enrolment-test-user"
    async with SessionLocal() as session:
        await publish_module(session, "python-core", lesson_numbers={1, 2, 3})
        assert await enrol_user(session, user_id) == 0
        session.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                       is_completed=True, completed_at=datetime.now(UTC)))
        await session.commit()
        assert await enrol_user(session, user_id) == 3
        assert await enrol_user(session, user_id) == 0
        states = list((await session.scalars(select(ReviewState).where(ReviewState.user_id == user_id))).all())
        assert len(states) == 3
        assert {state.objective_id for state in states} == {"pc-1-print", "pc-1-division", "pc-1-conversion"}


@pytest.mark.asyncio
async def test_published_version_is_immutable(tmp_path: Path, monkeypatch) -> None:
    import app.services.review_catalog as catalog_service

    original = catalog_service.REVIEW_DIR / "python-core.yaml"
    data = yaml.safe_load(original.read_text(encoding="utf-8"))
    monkeypatch.setattr(catalog_service, "REVIEW_DIR", tmp_path)
    target = tmp_path / "python-core.yaml"
    target.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    async with SessionLocal() as session:
        await publish_module(session, "python-core", lesson_numbers={1, 2, 3})
        assert await publish_module(session, "python-core", lesson_numbers={1, 2, 3}) == 0
        data["items"][0]["prompt_markdown"] = "Changed prompt without version bump"
        target.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
        with pytest.raises(ValueError, match="changed without a new version"):
            await publish_module(session, "python-core", lesson_numbers={1, 2, 3})
