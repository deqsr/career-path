import pytest
from httpx import ASGITransport, AsyncClient

from app.core.security import create_access_token
from app.main import app


@pytest.mark.asyncio
async def test_generated_evaluation_does_not_claim_ai_or_mastery() -> None:
    token = create_access_token("test-report-student")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post(
            "/api/v1/profile/evaluations/generate",
            json={},
            headers={"Authorization": f"Bearer {token}"},
        )
    assert response.status_code == 200
    body = response.json()
    assert body["evaluator_type"] == "rules"
    assert "AI Mentor" not in body["full_report_markdown"]
    assert "стабільне засвоєння" not in body["full_report_markdown"]
