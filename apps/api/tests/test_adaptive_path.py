from datetime import UTC, datetime
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes.roadmap import get_next_step, get_revision_sequence
from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    ReviewState,
    UserLessonProgress,
)
from app.db.session import SessionLocal
from app.main import app
from app.services import adaptive_path
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_disabled_does_not_read_evidence(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", False)
    async with SessionLocal() as db:
        assert await get_next_step("unused", db) == {"status": "retention_disabled", "next_step": None}


@pytest.mark.asyncio
async def test_no_evidence_is_not_a_gap(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    async with SessionLocal() as db:
        assert await get_next_step(str(uuid4()), db) == {"status": "no_evidence", "next_step": None}


@pytest.mark.asyncio
async def test_suggestion_is_eligible_personal_and_actionable(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user = str(uuid4())
    accuracy = 0.25
    print_accuracy = 0

    async def samples(_db, user_id):
        assert user_id == user
        return [{"objective_id": key, "attempts": attempts, "accuracy": rate}
                for key, attempts, rate in [("pc-1-conversion", 4, accuracy),
                                             ("pc-1-print", 1, print_accuracy), ("pc-1-division", 10, 0)]]

    monkeypatch.setattr(adaptive_path, "objective_mastery", samples)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        for key, status in [("pc-1-conversion", "scheduled"), ("pc-1-print", "scheduled"),
                            ("pc-1-division", "suspended")]:
            obj = await db.get(LearningObjective, key)
            db.add(ReviewState(user_id=user, objective_id=key, status=status,
                               due_at=datetime.now(UTC), active_content_revision=obj.content_revision))
        await db.flush()
        assert (await get_next_step(user, db))["status"] == "no_eligible_evidence"
        db.add(UserLessonProgress(user_id=user, lesson_id="lesson-python-core-1", is_completed=True))
        await db.flush()
        result = await get_next_step(user, db)
        assert result["status"] == "recommended"
        step = result["next_step"]
        assert (step["objective_id"], step["independent_attempts"], step["independent_accuracy"]) == (
            "pc-1-conversion", 4, 0.25,
        )
        assert step["action"] == {"kind": "revisit_lesson", "href": "/lessons/lesson-python-core-1"}
        accuracy = 1
        assert (await get_next_step(user, db))["next_step"]["objective_id"] == "pc-1-print"
        print_accuracy = 1
        assert (await get_next_step(user, db)) == {"status": "no_observed_gap", "next_step": None}


@pytest.mark.asyncio
async def test_route_uses_authenticated_identity(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = "/api/v1/roadmap/next-step"
        assert (await client.get(path)).status_code == 401
        r = await client.get(path, headers={"Authorization": f"Bearer {create_access_token(str(uuid4()))}"})
        assert r.status_code == 200
        assert r.json() == {"status": "no_evidence", "next_step": None}


@pytest.mark.asyncio
async def test_revision_sequence_reuses_ranking_limits_and_eligibility(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user = str(uuid4())
    samples = {
        "pc-1-conversion": (4, 0.25),
        "pc-1-print": (1, 0),
        "pc-1-division": (8, 0.5),
        "pc-2-slice": (10, 0),
        "pc-2-length": (40, 0),  # suspended
        "pc-2-format": (40, 0),  # stale state revision
        "pc-3-branches": (40, 0),  # lesson not completed
    }

    async def observations(_db, user_id):
        assert user_id == user
        return [{"objective_id": key, "attempts": n, "accuracy": accuracy}
                for key, (n, accuracy) in samples.items()]

    monkeypatch.setattr(adaptive_path, "objective_mastery", observations)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        for key in samples:
            obj = await db.get(LearningObjective, key)
            db.add(ReviewState(
                user_id=user, objective_id=key, status="suspended" if key == "pc-2-length" else "scheduled",
                due_at=datetime.now(UTC), active_content_revision=(
                    obj.content_revision + 1 if key == "pc-2-format" else obj.content_revision
                ),
            ))
        for lesson in ("lesson-python-core-1", "lesson-python-core-2"):
            db.add(UserLessonProgress(user_id=user, lesson_id=lesson, is_completed=True))
        await db.flush()
        result = await get_revision_sequence(user, db)
        assert result["status"] == "recommended"
        assert [step["objective_id"] for step in result["steps"]] == [
            "pc-2-slice", "pc-1-conversion", "pc-1-print",
        ]
        assert [step["position"] for step in result["steps"]] == [1, 2, 3]
        assert all(step["reason"] == "observed_imperfect_independent_accuracy" for step in result["steps"])
        assert result["changes_curriculum"] is False
        first = {key: value for key, value in result["steps"][0].items() if key not in {"position", "reason"}}
        assert first == (await get_next_step(user, db))["next_step"]
        assert first["action"]["href"] == "/lessons/lesson-python-core-2"
        samples.clear()
        assert (await get_revision_sequence(user, db))["steps"] == []


@pytest.mark.asyncio
async def test_revision_sequence_no_evidence_route(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = "/api/v1/roadmap/revision-sequence"
        assert (await client.get(path)).status_code == 401
        response = await client.get(path, headers={"Authorization": f"Bearer {create_access_token(str(uuid4()))}"})
        assert response.status_code == 200
        assert response.json()["status"] == "no_evidence"
        assert response.json()["steps"] == []


@pytest.mark.asyncio
async def test_revision_focus_only_contains_actual_module_evidence(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user = str(uuid4())
    samples = {"pc-1-print": (2, 0.5), "fixture-cross-module": (10, 0)}

    async def observations(_db, user_id):
        assert user_id == user
        return [{"objective_id": key, "attempts": n, "accuracy": rate}
                for key, (n, rate) in samples.items()]

    monkeypatch.setattr(adaptive_path, "objective_mastery", observations)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        # Only Python has a published bank at this base. In the isolated test DB,
        # create a second-module relation without publishing real draft content.
        db.add(LearningObjective(id="fixture-cross-module", lesson_id="lesson-habits-1",
                                 title="Fixture objective", prerequisite_lesson_ids=["lesson-habits-1"]))
        publication = await db.get(CatalogLessonPublication, "lesson-habits-1")
        if publication is None:
            db.add(CatalogLessonPublication(lesson_id="lesson-habits-1", catalog_revision=1,
                                            editorial_status="published", published_at=datetime.now(UTC)))
        else:
            publication.editorial_status = "published"
        await db.flush()
        for key in samples:
            obj = await db.get(LearningObjective, key)
            db.add(ReviewState(user_id=user, objective_id=key, status="scheduled",
                               due_at=datetime.now(UTC), active_content_revision=obj.content_revision))
            db.add(UserLessonProgress(user_id=user, lesson_id=obj.lesson_id, is_completed=True))
        await db.flush()

        all_modules = await get_revision_sequence(user, db)
        assert [step["objective_id"] for step in all_modules["steps"]] == [
            "fixture-cross-module", "pc-1-print",
        ]
        assert all_modules["focus_module_id"] is None
        focused = await get_revision_sequence(user, db, "python-core")
        assert focused["focus_module_id"] == "python-core"
        assert [step["objective_id"] for step in focused["steps"]] == ["pc-1-print"]
        # No outside recommendations even though a verified gap exists elsewhere.
        samples.pop("pc-1-print")
        empty = await get_revision_sequence(user, db, "python-core")
        assert empty["status"] == "no_evidence_in_focus" and empty["steps"] == []
        assert (await get_revision_sequence(user, db, "does-not-exist"))["status"] == "focus_unavailable"
        samples["pc-1-print"] = (2, 1)
        assert (await get_revision_sequence(user, db, "python-core"))["status"] == "no_observed_gap"


@pytest.mark.asyncio
async def test_revision_focus_query_validation(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    headers = {"Authorization": f"Bearer {create_access_token(str(uuid4()))}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = "/api/v1/roadmap/revision-sequence"
        r = await client.get(path, params={"focus_module_id": "python-core"}, headers=headers)
        assert r.status_code == 200
        assert r.json()["status"] == "no_evidence_in_focus"
        assert r.json()["focus_module_id"] == "python-core"
        assert r.json()["steps"] == []
        assert (await client.get(path, params={"focus_module_id": "x" * 65}, headers=headers)).status_code == 422
