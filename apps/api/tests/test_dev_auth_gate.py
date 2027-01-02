import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi import HTTPException

from app.api.routes import auth


@pytest.mark.parametrize(
    ("environment", "allow_demo_user"),
    [("development", False), ("staging", True), ("staging", False),
     ("production", True), ("production", False), ("Development", True),
     ("test", True), ("", True)],
)
def test_demo_and_restore_deny_outside_explicit_development(monkeypatch, environment, allow_demo_user):
    monkeypatch.setattr(auth, "get_settings", lambda: SimpleNamespace(
        environment=environment, allow_demo_user=allow_demo_user,
        dev_session_email=None,
    ))
    create_token = Mock()
    monkeypatch.setattr(auth, "create_access_token", create_token)
    session = SimpleNamespace(scalar=AsyncMock(), commit=AsyncMock(), add=Mock())
    for attempt in [auth.demo_login(), auth.restore_dev_session(session)]:
        with pytest.raises(HTTPException) as failure:
            asyncio.run(attempt)
        assert failure.value.status_code == 404
    session.scalar.assert_not_awaited()
    session.commit.assert_not_awaited()
    session.add.assert_not_called()
    create_token.assert_not_called()


def test_explicit_development_demo_stays_available(monkeypatch):
    monkeypatch.setattr(auth, "get_settings", lambda: SimpleNamespace(
        environment="development", allow_demo_user=True, dev_session_email=None,
    ))
    assert asyncio.run(auth.demo_login()).access_token == "demo-access-token"


def test_explicit_development_restore_stays_available(monkeypatch):
    monkeypatch.setattr(auth, "get_settings", lambda: SimpleNamespace(
        environment="development", allow_demo_user=True, dev_session_email=None,
    ))
    create_token = Mock(return_value="synthetic-token")
    monkeypatch.setattr(auth, "create_access_token", create_token)
    session = SimpleNamespace(
        scalar=AsyncMock(return_value=SimpleNamespace(id="synthetic-user")),
        commit=AsyncMock(), add=Mock(),
    )
    assert asyncio.run(auth.restore_dev_session(session)).access_token == "synthetic-token"
    session.scalar.assert_awaited_once()
    session.commit.assert_not_awaited()
    session.add.assert_not_called()
    create_token.assert_called_once_with("synthetic-user")
