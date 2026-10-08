import pytest
from httpx import ASGITransport, AsyncClient

from app.core.security import create_access_token
from app.main import app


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
async def test_run_code_execution_and_safety() -> None:
    token = create_access_token("test-student")
    headers = {"Authorization": f"Bearer {token}"}
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Valid python script execution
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

        # 2. Blocked unsafe import (AST security validation)
        res_blocked = await client.post(
            "/api/v1/mentor/run-code",
            json={"code": "import socket\ns = socket.socket()"},
            headers=headers,
        )
        assert res_blocked.status_code == 200
        data_blocked = res_blocked.json()
        assert data_blocked["status"] == "error"
        assert "недоступний" in data_blocked["stderr"]

        # 3. Syntax error detection
        res_syntax = await client.post(
            "/api/v1/mentor/run-code",
            json={"code": "def broken_code("},
            headers=headers,
        )
        assert res_syntax.status_code == 200
        data_syntax = res_syntax.json()
        assert data_syntax["status"] == "error"
        assert "Синтаксична помилка" in data_syntax["stderr"]


@pytest.mark.asyncio
async def test_profile_endpoint() -> None:
    from app.db.base import Base
    from app.db.ensure_schema import ensure_schema
    from app.db.models import User
    from app.db.session import SessionLocal, engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(ensure_schema)

    async with SessionLocal() as db:
        user = await db.get(User, "b03ffb65-0f82-4b3b-a21c-c36673f023bb")
        if not user:
            user = User(id="b03ffb65-0f82-4b3b-a21c-c36673f023bb", email="student@career.path", password_hash="dummy")
            db.add(user)
            await db.commit()

    token = create_access_token("b03ffb65-0f82-4b3b-a21c-c36673f023bb")
    headers = {"Authorization": f"Bearer {token}"}
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/v1/profile", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert "email" in data
        assert "stats" in data
        assert "latest_evaluation" in data
        assert data["latest_evaluation"] is not None
        assert data["latest_evaluation"]["overall_score"] == 5.0
        assert len(data["latest_evaluation"]["radar_competencies"]) == 12
        assert len(data["evaluations_history"]) >= 1


