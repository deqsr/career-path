from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import StudentEvaluation, User
from app.db.session import SessionLocal
from app.main import app


@pytest.mark.asyncio
async def test_legacy_progress_report_is_archived_without_claims(monkeypatch):
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    user, stranger = str(uuid4()), str(uuid4())
    legacy_id = str(uuid4())
    now = datetime.now(UTC)
    async with SessionLocal() as db:
        db.add(User(id=user, email=f"{user}@example.test", password_hash="fixture"))
        db.add(StudentEvaluation(
            id=legacy_id, user_id=user, evaluator_type="rules", evaluator_name="Автоматичний підрахунок",
            version_title="Діагностика #2: зріз прогресу", overall_score=5.4,
            current_level_label="Початківець+ (5.4/10)",
            summary="Автоматичний зріз за кількістю зроблених задач.",
            radar_competencies=[{"skill": "legacy-fixture", "score": 9}],
            strengths=[{"title": "legacy-fixture", "desc": "fake skill"}],
            bottlenecks=[{"title": "legacy-fixture", "desc": "fake weakness"}],
            theory_mastery={"completed_topics": [{"topic": "legacy-fixture"}]},
            action_plan=[{"step": 1, "title": "legacy-fixture", "desc": "fake plan"}],
            full_report_markdown="## Оцінка динаміки: **5.4 / 10** — legacy-fixture",
            created_at=now,
        ))
        await db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(user)}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        profile = (await client.get("/api/v1/profile", headers=headers)).json()
        assert profile["latest_evaluation"] is None
        assert len(profile["evaluations_history"]) == 1
        archived = profile["evaluations_history"][0]
        assert archived["id"] == legacy_id and archived["evaluator_type"] == "legacy_progress"
        assert archived["overall_score"] is None and "5.4" not in str(archived)
        detail = (await client.get(f"/api/v1/profile/evaluations/{legacy_id}", headers=headers)).json()
        assert detail["evaluator_type"] == "legacy_progress" and detail["overall_score"] is None
        assert detail["radar_competencies"] == detail["strengths"] == detail["bottlenecks"] == []
        assert detail["theory_mastery"]["completed_topics"] == [] and detail["action_plan"] == []
        assert detail["full_report_markdown"] == "" and "legacy-fixture" not in str(detail)
        assert (await client.get(f"/api/v1/profile/evaluations/{legacy_id}", headers={
            "Authorization": f"Bearer {create_access_token(stranger)}",
        })).status_code == 404
        generated = (await client.post("/api/v1/profile/evaluations/generate", json={}, headers=headers)).json()
        assert generated["overall_score"] is None and generated["evaluator_type"] == "rules"
        # Keep the legacy row newer to test latest selection rather than insertion order.
        async with SessionLocal() as db:
            verified = await db.get(StudentEvaluation, generated["id"])
            verified.created_at = now - timedelta(days=1)
            await db.commit()
        profile = (await client.get("/api/v1/profile", headers=headers)).json()
        assert profile["evaluations_history"][0]["id"] == legacy_id
        assert profile["latest_evaluation"]["id"] == generated["id"]
    async with SessionLocal() as db:
        legacy = await db.get(StudentEvaluation, legacy_id)
        assert legacy.overall_score == 5.4 and "legacy-fixture" in legacy.full_report_markdown
