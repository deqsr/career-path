import json

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes import ai_connection
from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app
from app.services.ai_gateway import request_completion

URL = "/api/v1/ai/review-benchmark"


@pytest.mark.asyncio
async def test_explicit_case_selection_and_default_contract(monkeypatch):
    calls = []
    response_data = {"line": 1, "first": 1, "second": 2, "expected": 1, "shared_default": True}

    def handler(request):
        payload = json.loads(request.content)
        calls.append(payload)
        assert payload["model"] == "chosen" and payload["max_tokens"] == 96
        assert "def remember(value, history=[])" in payload["messages"][0]["content"]
        assert "free_delivery" not in payload["messages"][0]["content"]
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(response_data)}}]})

    async def mock_gateway(connection, messages, settings, **kwargs):
        return await request_completion(connection, messages, settings,
                                        transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(ai_connection, "request_completion", mock_gateway)
    monkeypatch.setattr(get_settings(), "ai_allow_private_endpoints", False)
    headers = {"Authorization": f"Bearer {create_access_token('benchmark-cases-test')}"}
    body = {"api_base_url": "https://8.8.8.8/v1", "api_key": "private-key",
            "model": "chosen", "fallback_models": ["unused"]}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get(URL + "/cases")).status_code == 401
        catalog = (await client.get(URL + "/cases", headers=headers)).json()["cases"]
        assert [c["case_id"] for c in catalog] == ["delivery-boundary-v1", "shared-default-list-v1"]
        assert (await client.get(URL, headers=headers)).json() == catalog[0]
        selected_url = URL + "?case_id=shared-default-list-v1"
        assert (await client.get(selected_url, headers=headers)).json() == catalog[1]
        assert (await client.post(URL + "?case_id=arbitrary", headers=headers, json=body)).status_code == 404
        assert not calls
        response = await client.post(selected_url, headers=headers, json=body)
        assert response.status_code == 200
        result = response.json()
        assert result["case_id"] == catalog[1]["case_id"]
        assert result["met_count"] == result["check_count"] == 5
        assert result["executed"] is False
        response_data.update(second=1, shared_default=False, first=True)
        response = await client.post(selected_url, headers=headers, json=body)
        assert response.json()["met_count"] == 2
        assert len(calls) == 2
