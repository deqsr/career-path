import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes import ai_connection
from app.api.schemas.retention import AIConnection
from app.core.config import Settings, get_settings
from app.core.security import create_access_token
from app.main import app
from app.services.ai_gateway import GatewayUnavailable, request_completion


@pytest.mark.asyncio
async def test_model_test_errors_are_actionable_and_never_echo_upstream(monkeypatch):
    statuses = [401, 403, 429, 404, 503, 400, "timeout", "malformed", (401, 429)]
    expected = ["authorization_rejected", "authorization_rejected", "rate_limited",
                "model_or_endpoint_not_found", "provider_unavailable", "unconfirmed",
                "timeout", "invalid_response", "unconfirmed"]
    selected = 0
    calls = 0

    def handler(request):
        nonlocal calls
        status = statuses[selected]
        if isinstance(status, tuple):
            status = status[calls % len(status)]
        calls += 1
        if status == "timeout":
            raise httpx.ReadTimeout("private-url private-key")
        if status == "malformed":
            return httpx.Response(200, content=b"private-upstream-body")
        return httpx.Response(status, text="private-upstream-body")

    async def mock_gateway(connection, messages, settings, **kwargs):
        return await request_completion(connection, messages, settings,
                                        transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(ai_connection, "request_completion", mock_gateway)
    monkeypatch.setattr(get_settings(), "ai_allow_private_endpoints", False)
    headers = {"Authorization": f"Bearer {create_access_token('diagnostic-test')}"}
    body = {"api_base_url": "https://8.8.8.8/v1", "api_key": "private-key", "model": "chosen"}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        for index, reason in enumerate(expected):
            selected = index
            for endpoint in ("/ai/connection/preflight", "/ai/review-benchmark"):
                response = await client.post("/api/v1" + endpoint, headers=headers, json=body)
                assert response.status_code == 503
                assert response.json()["detail"]["code"] == reason
                assert "private-" not in response.text and body["api_base_url"] not in response.text
        invalid = await client.post("/api/v1/ai/connection/preflight", headers=headers,
                                    json={**body, "api_key": "private-key\n"})
        assert invalid.status_code == 422
        assert invalid.json()["detail"]["code"] == "invalid_connection"
        assert "private-key" not in invalid.text
    connection = AIConnection(**body)
    with pytest.raises(GatewayUnavailable) as exc:
        await request_completion(connection, [], Settings(),
                                 transport=httpx.MockTransport(lambda _: httpx.Response(429)))
    assert exc.value.reason == "unconfirmed"  # ordinary gateway remains generic
