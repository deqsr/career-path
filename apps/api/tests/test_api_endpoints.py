import json
from uuid import uuid4

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app
from app.services import sandbox_transport


@pytest.mark.asyncio
async def test_health_endpoint() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "career-path-api"


@pytest.mark.asyncio
async def test_run_code_receipts_from_isolated_runner(monkeypatch: pytest.MonkeyPatch) -> None:
    fixtures = {
        "x = 40 + 2\nprint(f'Answer is {x}')": {
            "status": "ok", "stdout": "Answer is 42\n", "stderr": "", "exit_code": 0,
        },
        "import socket\ns = socket.socket()": {
            "status": "error", "stdout": "", "stderr": "недоступний імпорт", "exit_code": 1,
        },
        "def broken_code(": {
            "status": "error", "stdout": "", "stderr": "Синтаксична помилка", "exit_code": 1,
        },
    }
    seen = []

    def handler(request):
        assert request.url.path == "/run"
        assert request.headers["X-Sandbox-Token"] == get_settings().sandbox_shared_token
        code = json.loads(request.content)["code"]
        seen.append(code)
        return httpx.Response(200, json=fixtures[code])

    def sandbox_client(*args, **kwargs):
        return httpx.AsyncClient(transport=httpx.MockTransport(handler), base_url="http://sandbox")

    monkeypatch.setattr(sandbox_transport, "sandbox_client", sandbox_client)
    token = create_access_token("test-student")
    headers = {"Authorization": f"Bearer {token}"}
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Preserve and normalize the isolated runner success receipt
        res_ok = await client.post(
            "/api/v1/mentor/run-code",
            json={"code": "x = 40 + 2\nprint(f'Answer is {x}')"},
            headers=headers,
        )

        assert res_ok.status_code == 200
        data_ok = res_ok.json()
        assert data_ok["status"] == "success"
        assert "Answer is 42" in data_ok["stdout"]
        assert data_ok["exit_code"] == 0

        # 2. Preserve the isolated runner rejection receipt (no host execution)
        res_blocked = await client.post(
            "/api/v1/mentor/run-code",
            json={"code": "import socket\ns = socket.socket()"},
            headers=headers,
        )
        assert res_blocked.status_code == 200
        data_blocked = res_blocked.json()
        assert data_blocked["status"] == "error"
        assert "недоступний" in data_blocked["stderr"]

        # 3. Preserve the isolated runner syntax error receipt
        res_syntax = await client.post(
            "/api/v1/mentor/run-code",
            json={"code": "def broken_code("},
            headers=headers,
        )
        assert res_syntax.status_code == 200
        data_syntax = res_syntax.json()
        assert data_syntax["status"] == "error"
        assert "Синтаксична помилка" in data_syntax["stderr"]
        assert seen == list(fixtures)


@pytest.mark.asyncio
async def test_course_runner_fails_closed_with_retention_enabled(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "retention_enabled", True)

    def unavailable_sandbox(*args, **kwargs):
        raise httpx.ConnectError("sandbox offline")

    monkeypatch.setattr(sandbox_transport, "sandbox_client", unavailable_sandbox)
    code = (
        "def safe_divide(a, b):\n"
        "    try:\n"
        "        return a / b\n"
        "    except ZeroDivisionError:\n"
        "        return None\n"
        "res = safe_divide(10, 0)\n"
        "assert safe_divide(10, 2) == 5.0\n"
        "assert res is None\n"
        "print('tests passed')"
    )
    token = create_access_token("test-student-course")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post(
            "/api/v1/mentor/run-code",
            json={"code": code},
            headers={"Authorization": f"Bearer {token}"},
        )
    assert response.status_code == 200
    assert response.json()["status"] == "runner_unavailable"
    assert response.json()["exit_code"] is None
    assert not response.json()["stdout"]


@pytest.mark.asyncio
async def test_course_runner_normalizes_isolated_sandbox_success(monkeypatch: pytest.MonkeyPatch) -> None:
    def sandbox_client(*args, **kwargs):
        return httpx.AsyncClient(
            transport=httpx.MockTransport(
                lambda request: httpx.Response(
                    200, json={"status": "ok", "stdout": "5\n", "stderr": "", "exit_code": 0}
                )
            ),
            base_url="http://sandbox",
        )

    monkeypatch.setattr(sandbox_transport, "sandbox_client", sandbox_client)
    token = create_access_token("test-student-course-sandbox")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post(
            "/api/v1/mentor/run-code",
            json={"code": "print(5)"},
            headers={"Authorization": f"Bearer {token}"},
        )
    assert response.status_code == 200
    assert response.json() == {"status": "success", "stdout": "5\n", "stderr": "", "exit_code": 0}


@pytest.mark.asyncio
async def test_course_runner_never_uses_local_fallback_in_production(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "environment", "production")

    def unavailable_sandbox(*args, **kwargs):
        raise httpx.ConnectError("sandbox offline")

    monkeypatch.setattr(sandbox_transport, "sandbox_client", unavailable_sandbox)
    token = create_access_token("test-student-production")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post(
            "/api/v1/mentor/run-code",
            json={"code": "print(5)"},
            headers={"Authorization": f"Bearer {token}"},
        )
    assert response.status_code == 200
    assert response.json()["status"] == "runner_unavailable"


@pytest.mark.asyncio
async def test_profile_endpoint_archives_legacy_without_verified_score() -> None:
    from app.db.models import StudentEvaluation, User
    from app.db.session import SessionLocal

    owner = str(uuid4())
    legacy_id = str(uuid4())
    async with SessionLocal() as db:
        db.add(User(id=owner, email=f"{owner}@example.test", password_hash="fixture"))
        db.add(StudentEvaluation(
            id=legacy_id, user_id=owner, version_title="Legacy report",
            evaluator_type="human_mentor", evaluator_name="Fixture",
            overall_score=5.0, current_level_label="Legacy score",
            summary="Legacy inference", full_report_markdown="Legacy private score",
            radar_competencies=[{"title": "Unverified"}],
        ))
        await db.commit()

    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/v1/profile", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["email"] == f"{owner}@example.test"
        assert "stats" in data
        assert data["latest_evaluation"] is None
        assert len(data["evaluations_history"]) == 1
        archived = data["evaluations_history"][0]
        assert archived["id"] == legacy_id
        assert archived["evaluator_type"] == "legacy_progress"
        assert archived["overall_score"] is None
        detail = (await client.get(f"/api/v1/profile/evaluations/{legacy_id}", headers=headers)).json()
        assert detail["overall_score"] is None
        assert detail["radar_competencies"] == []
        assert "Legacy private score" not in str(detail)


@pytest.mark.asyncio
async def test_restore_dev_session_is_disabled_without_demo_user(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(get_settings(), "allow_demo_user", False)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post("/api/v1/auth/restore-dev-session", json={})
    assert response.status_code == 404
    assert "access_token" not in response.json()
