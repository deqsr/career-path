"""Source disappearance after a consented model response must not save orphan drafts."""

import json
from unittest.mock import patch

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.schemas.retention import AIConnection
from app.db.base import Base
from app.db.models import Note, NoteRecallDraft
from app.services import note_recall


@pytest.mark.asyncio
async def test_deleted_note_during_generation_is_source_changed():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as session:
            session.add(Note(id="note", user_id="owner", title="Fixture",
                             content_markdown="The queue processes items in order. " * 5))
            await session.commit()
        async def complete(*args):
            async with sessions() as writer:
                await writer.delete(await writer.get(Note, "note"))
                await writer.commit()
            return json.dumps({"questions": [{
                "source_excerpt": "The queue processes items in order.",
                "prompt": "How does the queue process items?",
                "reference": "In order.",
                "rubric": [{"criterion_id": "order", "description": "States the ordering."}],
            }]})
        async with sessions() as session:
            preview = await note_recall.preview_recall_source(session, "owner", "note", 1)
            with patch.object(note_recall, "request_completion", complete):
                with pytest.raises(HTTPException) as error:
                    await note_recall.generate_drafts(session, "owner", "note", 1,
                        AIConnection(api_base_url="https://provider.example.invalid/v1",
                                     model="fixture", api_key="synthetic-key"),
                        preview_digest=preview["preview_digest"])
            assert error.value.status_code == 409
            assert error.value.detail == {"code": "source_changed"}
            assert list((await session.scalars(select(NoteRecallDraft))).all()) == []
    finally:
        await engine.dispose()
