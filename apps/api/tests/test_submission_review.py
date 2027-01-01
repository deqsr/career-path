import json
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.security import create_access_token
from app.db.models import LearningTask, UserTaskProgress
from app.db.session import SessionLocal
from app.main import app
from app.services import submission_review


@pytest.mark.asyncio
async def test_preview_and_opt_in_review_are_private_and_advisory(monkeypatch):
    owner, stranger = str(uuid4()), str(uuid4())
    code = 'private_name = "private_value" # private_comment\nif private_name:\n    print(private_name)\n'
    async with SessionLocal() as db:
        task = await db.scalar(select(LearningTask).limit(1))
        assert task.acceptance_criteria
        db.add(UserTaskProgress(task_id=task.id, user_id=owner, submitted_code=code))
        task_id = task.id
        await db.commit()
    calls = []
    invalid = False

    async def fake(connection, messages, settings):
        calls.append(messages)
        sent = json.loads(messages[1]["content"])
        line = sent["lines"][0]
        return json.dumps({"findings": [{"line": line["line"], "quote": "fake" if invalid else line["quote"],
                                         "criterion_id": sent["criteria"][0]["id"],
                                         "question": "Що станеться для порожнього рядка?"}]})
    monkeypatch.setattr(submission_review, "request_completion", fake)
    url = f"/api/v1/tasks/{task_id}/submission-review"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    other = {"Authorization": f"Bearer {create_access_token(stranger)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get(url + "/preview", headers=other)).status_code == 404
        preview = (await client.get(url + "/preview", headers=headers)).json()
        assert "private_" not in json.dumps(preview)
        assert calls == []
        payload = {"preview_digest": "0" * 64, "ai_connection": {
            "api_base_url": "https://example.com/v1", "api_key": "private-key", "model": "fake"}}
        assert (await client.post(url, headers=headers, json=payload)).status_code == 409
        assert calls == []
        payload["preview_digest"] = preview["digest"]
        response = await client.post(url, headers=headers, json=payload)
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["verified"] is False and body["executed"] is False
        assert body["findings"][0]["quote"] == preview["lines"][0]["quote"]
        assert "private_" not in json.dumps(calls) and owner not in json.dumps(calls)
        invalid = True
        assert (await client.post(url, headers=headers, json=payload)).status_code == 503
    async with SessionLocal() as db:
        progress = await db.scalar(select(UserTaskProgress).where(UserTaskProgress.user_id == owner))
        assert progress.submitted_code == code and progress.status == "not_started"
