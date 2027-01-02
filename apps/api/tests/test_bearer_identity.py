from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.core import security
from app.core.config import Settings

FIXTURE_SECRET = "mock-only-key-for-isolated-auth-tests-123456"


def request_with_header(value: str | None) -> Request:
    return Request({"type": "http", "headers": [] if value is None else [(b"authorization", value.encode())]})


def fixture_settings(environment: str = "development", demo: bool = True) -> Settings:
    return Settings(
        environment=environment, database_url="postgresql+asyncpg://synthetic:fixture-only@db.example.invalid:5432/test", allow_demo_user=demo, jwt_secret=FIXTURE_SECRET,
        sandbox_shared_token="mock-only-sandbox-credential-123456", ai_allow_private_endpoints=False,
    )


@pytest.mark.asyncio
async def test_local_explicit_demo_and_intentional_missing_header_are_distinct(monkeypatch):
    monkeypatch.setattr(security, "get_settings", lambda: fixture_settings())
    assert await security.current_user_id(request_with_header("Bearer demo-access-token")) == "demo-user"
    missing = await security.current_user_id(request_with_header(None))
    assert missing != "demo-user"
    signed = security.create_access_token("fixture-user")
    assert await security.current_user_id(request_with_header(f"Bearer {signed}")) == "fixture-user"


@pytest.mark.asyncio
@pytest.mark.parametrize("header", ["Bearer invalid-fixture", "Basic fixture", "Bearer ", "", "Bearer"])
async def test_supplied_invalid_header_never_selects_local_demo(monkeypatch, header):
    monkeypatch.setattr(security, "get_settings", lambda: fixture_settings())
    with pytest.raises(HTTPException) as failure:
        await security.current_user_id(request_with_header(header))
    assert failure.value.status_code == 401


@pytest.mark.asyncio
async def test_expired_and_missing_claim_tokens_fail_even_in_development(monkeypatch):
    monkeypatch.setattr(security, "get_settings", lambda: fixture_settings())
    past = datetime.now(UTC) - timedelta(days=1)
    future = datetime.now(UTC) + timedelta(minutes=5)
    for payload in (
        {"sub": "fixture-user", "exp": past}, {"sub": "fixture-user"},
        {"exp": future}, {"sub": "", "exp": future},
    ):
        token = jwt.encode(payload, FIXTURE_SECRET, algorithm="HS256")
        with pytest.raises(HTTPException) as failure:
            await security.current_user_id(request_with_header(f"Bearer {token}"))
        assert failure.value.status_code == 401


@pytest.mark.asyncio
async def test_production_requires_valid_explicit_bearer(monkeypatch):
    monkeypatch.setattr(security, "get_settings", lambda: fixture_settings("production", False))
    for header in (None, "Bearer demo-access-token", "Bearer invalid-fixture"):
        with pytest.raises(HTTPException) as failure:
            await security.current_user_id(request_with_header(header))
        assert failure.value.status_code == 401
    signed = security.create_access_token("fixture-user")
    assert await security.current_user_id(request_with_header(f"Bearer {signed}")) == "fixture-user"
