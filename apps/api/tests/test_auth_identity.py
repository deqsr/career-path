import asyncio
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import jwt
import pytest
from fastapi import HTTPException, Request, Response

from app.api.routes import auth

TEST_SECRET = "synthetic-identity-test-secret-not-a-production-key"
TEST_USER = "11111111-1111-4111-8111-111111111111"


def request(token: str | None) -> Request:
    headers = [] if token is None else [(b"authorization", ("Bearer " + token).encode())]
    return Request({"type": "http", "headers": headers})


def signed_token(*, expires: datetime | None = None, with_exp: bool = True) -> str:
    payload = {"sub": TEST_USER}
    if with_exp:
        payload["exp"] = expires or datetime.now(UTC) + timedelta(minutes=5)
    return jwt.encode(payload, TEST_SECRET, algorithm="HS256")


@pytest.fixture
def strict_settings(monkeypatch):
    # Even if development demo behavior is enabled elsewhere, identity is strict.
    monkeypatch.setattr(auth, "get_settings", lambda: SimpleNamespace(
        jwt_secret=TEST_SECRET, jwt_algorithm="HS256", environment="development", allow_demo_user=True
    ))


def session_for(user_id: str | None):
    return SimpleNamespace(scalar=AsyncMock(return_value=user_id), add=Mock(), commit=AsyncMock())


def test_existing_account_returns_only_id_without_writes(strict_settings):
    session = session_for(TEST_USER)
    response = Response()
    identity = asyncio.run(auth.read_auth_identity(request(signed_token()), response, session))
    assert identity.model_dump() == {"user_id": TEST_USER}
    assert response.headers["cache-control"] == "no-store"
    session.scalar.assert_awaited_once()
    session.add.assert_not_called()
    session.commit.assert_not_awaited()


@pytest.mark.parametrize("token", [None, "demo-access-token", "invalid"])
def test_no_anonymous_or_demo_identity(strict_settings, token):
    session = session_for(TEST_USER)
    with pytest.raises(HTTPException) as failure:
        asyncio.run(auth.read_auth_identity(request(token), Response(), session))
    assert failure.value.status_code == 401
    session.scalar.assert_not_awaited()
    session.add.assert_not_called()
    session.commit.assert_not_awaited()


def test_expired_and_missing_exp_are_rejected(strict_settings):
    for token in [signed_token(expires=datetime.now(UTC) - timedelta(minutes=5)), signed_token(with_exp=False)]:
        session = session_for(TEST_USER)
        with pytest.raises(HTTPException) as failure:
            asyncio.run(auth.read_auth_identity(request(token), Response(), session))
        assert failure.value.status_code == 401
        session.scalar.assert_not_awaited()
        session.add.assert_not_called()
        session.commit.assert_not_awaited()


def test_missing_account_does_not_fall_back_or_create(strict_settings):
    session = session_for(None)
    with pytest.raises(HTTPException) as failure:
        asyncio.run(auth.read_auth_identity(request(signed_token()), Response(), session))
    assert failure.value.status_code == 401
    session.scalar.assert_awaited_once()
    session.add.assert_not_called()
    session.commit.assert_not_awaited()
