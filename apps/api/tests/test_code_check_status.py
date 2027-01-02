import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app
from app.services import code_check_status

URL = "/api/v1/analytics/code-check-status"


@pytest.mark.asyncio
async def test_read_only_runner_status_is_not_a_verified_check(monkeypatch):
    calls = []
    mode = "healthy"

    def handler(request):
        calls.append(request)
        assert request.method == "GET" and request.url.path == "/health"
        assert "X-Sandbox-Token" not in request.headers
        if mode == "timeout":
            raise httpx.ReadTimeout("private runner address or token")
        if mode == "redirect":
            return httpx.Response(302, headers={"Location": "http://example.invalid/private"})
        if mode == "oversized":
            return httpx.Response(200, content=b"x" * 2048)
        return httpx.Response(200, json={"status": "ok", "opaque": "private"} if mode == "healthy" else {"status": "unexpected"})

    monkeypatch.setattr(code_check_status, "sandbox_client", lambda *args, **kwargs: httpx.AsyncClient(
        transport=httpx.MockTransport(handler), base_url="http://sandbox", trust_env=False))
    settings = get_settings()
    headers = {"Authorization": f"Bearer {create_access_token('runner-status-test')}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get(URL)).status_code == 401
        monkeypatch.setattr(settings, "retention_enabled", False)
        assert (await client.get(URL, headers=headers)).json()["status"] == "retention_disabled"
        monkeypatch.setattr(settings, "retention_enabled", True)
        monkeypatch.setattr(settings, "retention_code_enabled", False)
        assert (await client.get(URL, headers=headers)).json()["status"] == "code_checks_disabled"
        assert not calls
        monkeypatch.setattr(settings, "retention_code_enabled", True)
        result = (await client.get(URL, headers=headers)).json()
        assert result["status"] == "reachable_unverified" and result["checker_verified"] is False
        assert "private" not in str(result)
        for condition in ("timeout", "redirect", "oversized", "malformed"):
            mode = condition
            response = await client.get(URL, headers=headers)
            assert response.json()["status"] == "not_confirmed"
            assert response.json()["checker_verified"] is False
            assert "private" not in response.text
        assert len(calls) == 5
