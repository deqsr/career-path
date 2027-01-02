"""The course runner must fail closed without executing learner code in the API."""

from types import SimpleNamespace
from unittest.mock import Mock

import httpx
import pytest

from app.api.routes import mentor
from app.api.schemas import RunCodeInput
from app.services import sandbox_transport


@pytest.mark.asyncio
@pytest.mark.parametrize("environment", ["development", "test", "production"])
async def test_course_runner_unavailable_never_executes_locally(monkeypatch, environment):
    import subprocess

    settings = SimpleNamespace(environment=environment, sandbox_shared_token="fixture-token")
    monkeypatch.setattr(mentor, "get_settings", lambda: settings)
    monkeypatch.setattr(mentor, "enforce_rate_limit", lambda *args, **kwargs: None)
    blocked = Mock(side_effect=AssertionError("Local code execution is forbidden"))
    monkeypatch.setattr(subprocess, "run", blocked)

    def unavailable(*args, **kwargs):
        raise httpx.ConnectError("synthetic runner unavailable")

    monkeypatch.setattr(sandbox_transport, "sandbox_client", unavailable)
    result = await mentor.run_code(RunCodeInput(code="pass"), "fixture-user")
    assert result["status"] == "runner_unavailable"
    assert result["stdout"] == "" and result["exit_code"] is None
    assert "synthetic" not in str(result)
    blocked.assert_not_called()


@pytest.mark.asyncio
@pytest.mark.parametrize("runner_status, expected", [("ok", "success"), ("error", "error")])
async def test_course_runner_preserves_isolated_result(monkeypatch, runner_status, expected):
    settings = SimpleNamespace(environment="test", sandbox_shared_token="fixture-token")
    monkeypatch.setattr(mentor, "get_settings", lambda: settings)
    monkeypatch.setattr(mentor, "enforce_rate_limit", lambda *args, **kwargs: None)
    sent = []

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, path, json, headers):
            sent.append((path, json, headers))
            return httpx.Response(
                200, request=httpx.Request("POST", "http://fixture.invalid/run"),
                json={"status": runner_status, "stdout": "fixture", "stderr": "",
                      "exit_code": 0 if runner_status == "ok" else 1},
            )

    def client(config, timeout_seconds):
        assert config is settings and timeout_seconds == 4.0
        return FakeClient()

    monkeypatch.setattr(sandbox_transport, "sandbox_client", client)
    result = await mentor.run_code(RunCodeInput(code="pass", stdin="fixture"), "fixture-user")
    assert result["status"] == expected and result["stdout"] == "fixture"
    assert sent == [("/run", {"code": "pass", "stdin": "fixture"},
                     {"X-Sandbox-Token": "fixture-token"})]
