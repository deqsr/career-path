import uuid
from datetime import UTC, datetime
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.core.security import create_access_token
from app.db.base import Base
from app.db.ensure_schema import ensure_schema
from app.db.models import (
    ReviewCard,
    User,
    UserLessonProgress,
)
from app.db.session import SessionLocal, engine
from app.main import app
from app.services.card_generator import sanitize_legacy_cards, sync_user_cards


async def ensure_test_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(ensure_schema)


@pytest.mark.asyncio
async def test_theory_cards_generated_strictly_for_completed_lessons():
    """Verifies that theory cards are only generated for completed lessons."""
    await ensure_test_db()
    uid = uuid.uuid4().hex
    user_id = f"test-learner-{uid}"

    async with SessionLocal() as session:
        user = User(
            id=user_id,
            email=f"{user_id}@example.com",
            password_hash="fakehash",
        )
        session.add(user)
        await session.commit()

        # Before completion: 0 theory cards
        count_before = await sync_user_cards(session, user_id)
        cards = (
            await session.scalars(
                select(ReviewCard).where(ReviewCard.user_id == user_id)
            )
        ).all()
        theory_before = [c for c in cards if c.card_kind == "theory"]
        assert len(theory_before) == 0

        # Mark Lesson 1 completed
        prog = UserLessonProgress(
            user_id=user_id,
            lesson_id="lesson-python-core-1",
            is_completed=True,
            completed_at=datetime.now(UTC),
        )
        session.add(prog)
        await session.commit()

        # After completion: sync generates theory cards for lesson 1 steps
        count_after = await sync_user_cards(session, user_id)
        assert count_after > 0

        cards_after = (
            await session.scalars(
                select(ReviewCard).where(ReviewCard.user_id == user_id)
            )
        ).all()
        theory_cards = [c for c in cards_after if c.card_kind == "theory"]
        assert len(theory_cards) > 0
        for tc in theory_cards:
            assert tc.node_id == "python-core"
            assert "Ментальна модель:" in tc.prompt
            assert tc.model_answer is not None
            assert tc.explanation is not None


@pytest.mark.asyncio
async def test_sanitize_legacy_empty_cards():
    """Verifies that legacy cards with empty prompts or raw slugs are enriched with full task briefs."""
    await ensure_test_db()
    uid = uuid.uuid4().hex
    user_id = f"legacy-user-{uid}"
    card_id = f"legacy-card-{uid}"

    async with SessionLocal() as session:
        user = User(
            id=user_id,
            email=f"{user_id}@example.com",
            password_hash="fakehash",
        )
        session.add(user)
        await session.commit()

        # Insert a legacy card mirroring what existed before
        legacy_card = ReviewCard(
            id=card_id,
            user_id=user_id,
            source_id="py-task-calculator",
            card_kind="task",
            prompt="",
            model_answer=None,
            explanation=None,
        )
        session.add(legacy_card)
        await session.commit()

        sanitized_count = await sanitize_legacy_cards(session)
        assert sanitized_count >= 1

        updated_card = await session.get(ReviewCard, card_id)
        assert updated_card is not None
        assert updated_card.card_kind == "micro_task"
        assert updated_card.challenge_type == "micro_katana"
        assert "Калькулятор" in updated_card.prompt or "item_price" in updated_card.prompt
        assert not updated_card.prompt.startswith("Повторення матеріалу: #")
        assert updated_card.model_answer is not None


@pytest.mark.asyncio
async def test_cognitive_queue_ordering():
    """Verifies that review sessions order cards: theory -> quiz -> interview -> practice."""
    await ensure_test_db()
    uid = uuid.uuid4().hex
    user_id = f"order-user-{uid}"
    now = datetime.now(UTC)

    async with SessionLocal() as session:
        user = User(
            id=user_id,
            email=f"{user_id}@example.com",
            password_hash="fakehash",
        )
        session.add(user)
        await session.commit()

        # Add 4 cards in reverse cognitive order
        p_card = ReviewCard(
            id=f"ord-p-{uid}",
            user_id=user_id,
            source_id=f"order-practice-{uid}",
            card_kind="micro_task",
            prompt="Practice Challenge",
            due_at=now,
        )
        i_card = ReviewCard(
            id=f"ord-i-{uid}",
            user_id=user_id,
            source_id=f"order-interview-{uid}",
            card_kind="interview",
            prompt="Interview Question",
            due_at=now,
        )
        q_card = ReviewCard(
            id=f"ord-q-{uid}",
            user_id=user_id,
            source_id=f"order-quiz-{uid}",
            card_kind="quiz",
            prompt="Quiz Trap",
            due_at=now,
        )
        t_card = ReviewCard(
            id=f"ord-t-{uid}",
            user_id=user_id,
            source_id=f"order-theory-{uid}",
            card_kind="theory",
            prompt="Core Mental Model",
            due_at=now,
        )

        session.add_all([p_card, i_card, q_card, t_card])
        await session.commit()

    token = create_access_token(user_id)
    headers = {"Authorization": f"Bearer {token}"}
    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
    ) as client:
        res = await client.get("/api/v1/review/session", headers=headers)
        assert res.status_code == 200
        data = res.json()
        cards = data["cards"]
        assert len(cards) == 4

        kinds = [c["card_kind"] for c in cards]
        # Theory must come before quiz, quiz before interview, interview before micro_task
        assert kinds == ["theory", "quiz", "interview", "micro_task"]
