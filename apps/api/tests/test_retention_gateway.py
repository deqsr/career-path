import asyncio
import json

import httpx
import pytest

from app.api.schemas.retention import AIConnection
from app.core.config import Settings
from app.services import ai_gateway
from app.services.ai_gateway import GatewayUnavailable, request_completion

CONNECTION = AIConnection(api_base_url="http://localhost:20128/v1", model="test-model", api_key="private-key")


@pytest.mark.asyncio
async def test_valid_completion_and_no_redirect_following() -> None:
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"ok":true}'}}]})

    result = await request_completion(CONNECTION, [{"role": "user", "content": "test"}],
                                      Settings(), transport=httpx.MockTransport(handler))
    assert json.loads(result) == {"ok": True}
    assert len(calls) == 1


@pytest.mark.asyncio
async def test_redirect_and_invalid_response_are_unavailable() -> None:
    for response in (httpx.Response(302, headers={"Location": "http://127.0.0.1/private"}),
                     httpx.Response(200, json={"choices": []})):
        with pytest.raises(GatewayUnavailable):
            await request_completion(CONNECTION, [{"role": "user", "content": "test"}],
                                     Settings(), transport=httpx.MockTransport(lambda _, result=response: result))


@pytest.mark.asyncio
async def test_transport_error_does_not_include_key() -> None:
    def fail(_: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("private-key")

    with pytest.raises(GatewayUnavailable) as caught:
        await request_completion(CONNECTION, [{"role": "user", "content": "test"}],
                                 Settings(), transport=httpx.MockTransport(fail))
    assert "private-key" not in str(caught.value)


@pytest.mark.asyncio
async def test_dns_validation_is_inside_the_total_15_second_budget(monkeypatch) -> None:
    original_timeout = asyncio.timeout
    requested_budgets = []

    async def slow_validation(*_args, **_kwargs) -> str:
        await asyncio.sleep(0.05)
        return "http://localhost:20128/v1"

    def accelerated_timeout(seconds: float):
        requested_budgets.append(seconds)
        return original_timeout(0.01)

    with monkeypatch.context() as patch:
        patch.setattr(ai_gateway, "_validated_base_url", slow_validation)
        patch.setattr(ai_gateway.asyncio, "timeout", accelerated_timeout)
        with pytest.raises(GatewayUnavailable):
            await request_completion(CONNECTION, [{"role": "user", "content": "test"}],
                                     Settings(), transport=httpx.MockTransport(lambda _: httpx.Response(200)))
    assert requested_budgets == [15]


@pytest.mark.asyncio
@pytest.mark.parametrize("endpoint", [
    "https://provider.example.invalid/v1?marker=synthetic-query",
    "https://provider.example.invalid/v1?",
    "https://synthetic-user:synthetic-password@provider.example.invalid/v1",
    "https://provider.example.invalid/v1#synthetic-fragment",
    "https://provider.example.invalid/v1#",
])
async def test_non_base_url_components_fail_before_transport(endpoint) -> None:
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(200, json={"choices": [{"message": {"content": "unexpected"}}]})

    connection = AIConnection(api_base_url=endpoint, model="fixture", api_key="synthetic-key")
    with pytest.raises(GatewayUnavailable) as caught:
        await request_completion(connection, [{"role": "user", "content": "fixture"}],
                                 Settings(ai_allow_private_endpoints=True),
                                 transport=httpx.MockTransport(handler), diagnostic=True)
    assert not calls
    assert caught.value.reason == "unconfirmed"
    assert "synthetic" not in str(caught.value)
