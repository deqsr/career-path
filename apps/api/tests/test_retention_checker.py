import httpx
import pytest
from datetime import UTC, datetime
import uuid

from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.config import Settings
from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import ReviewItemVersion, ReviewState, UserLessonProgress
from app.db.session import SessionLocal
from app.main import app
from app.services.practice_checker import CheckOutcome, check_practice
from app.services.review_catalog import enrol_user, publish_module


@pytest.mark.asyncio
async def test_checker_uses_bound_sandbox_verdict() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/check"
        return httpx.Response(200, json={"request_id": "attempt-1", "status": "passed",
                                         "passed_count": 2, "total_count": 2,
                                         "cases": [], "runtime_version": "3.12.9"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler), base_url="http://sandbox") as client:
        result = await check_practice("def f(x): return x", "f", [{"label": "a", "args": [1], "expected": 1},
                                                              {"label": "b", "args": [2], "expected": 2}],
                                      "3.12", "attempt-1", Settings(), client=client)
    assert result.status == "correct"


@pytest.mark.asyncio
async def test_mismatched_binding_is_unavailable() -> None:
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(lambda _: httpx.Response(200, json={
            "request_id": "forged", "status": "passed", "passed_count": 1,
            "total_count": 1, "cases": [], "runtime_version": "3.12"})),
        base_url="http://sandbox",
    ) as client:
        result = await check_practice("def f(x): return x", "f", [{"label": "a", "args": [1], "expected": 1}],
                                      "3.12", "attempt-1", Settings(), client=client)
    assert result.status == "unavailable"


@pytest.mark.asyncio
async def test_run_does_not_advance_and_code_check_uses_sandbox_verdict(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user_id = f"code-review-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-2",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        await db.commit()
        await enrol_user(db, user_id)
        states = list((await db.scalars(select(ReviewState).where(ReviewState.user_id == user_id))).all())
        for state in states:
            if state.objective_id != "pc-2-format":
                state.status = "suspended"
        first = await db.scalar(select(ReviewItemVersion).where(ReviewItemVersion.item_id == "pc-2-format-a"))
        first.publication_status = "suspended"
        await db.commit()

    async def fake_run(*_args, **_kwargs):
        return {"execution_status": "executed", "stdout": "hello", "stderr": "", "elapsed_ms": 4}

    async def fake_check(*_args, **_kwargs):
        return CheckOutcome("correct", "Усі випадки пройдено.")

    monkeypatch.setattr("app.services.practice_checker.run_practice", fake_run)
    monkeypatch.setattr("app.services.practice_checker.check_practice", fake_check)
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        started = await client.post("/api/v1/retention/sessions", headers=headers,
                                    json={"mode": "daily", "budget_seconds": 600})
        assert started.status_code == 201, started.text
        snap = started.json()
        step = snap["next_step"]
        assert step["kind"] == "code" and step["starter_code"]
        assert "private_tests" not in step
        path = f"/api/v1/retention/sessions/{snap['id']}/steps/{step['id']}"
        ran = await client.post(f"{path}/run", headers=headers,
                                json={"code": "def format_line(a, b): return f'{a}:{b}'", "stdin": ""})
        assert ran.status_code == 200 and ran.json()["execution_status"] == "executed"
        unchanged = (await client.get(f"/api/v1/retention/sessions/{snap['id']}", headers=headers)).json()
        assert unchanged["version"] == snap["version"]
        checked = await client.post(f"{path}/attempts",
                                    headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
                                    json={"expected_version": snap["version"], "attempt_kind": "answer",
                                          "answer_payload": {"kind": "code", "code": "def format_line(a, b): return f'{a}:{b}'"},
                                          "active_duration_seconds": 12})
        assert checked.status_code == 200, checked.text
        assert checked.json()["evaluation_status"] == "correct"
