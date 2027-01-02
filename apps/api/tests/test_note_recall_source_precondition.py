"""Revision-bound note recall writes use only the isolated test database."""

import asyncio
import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.api.routes import notes as notes_routes
from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import LearningObjective, NoteRecallDraft, ReviewItemVersion, ReviewState
from app.db.session import SessionLocal
from app.main import app
from app.services import note_recall

QUESTION = {
    "prompt": "What is the confirmed source?",
    "reference": "The learner checks the current note.",
    "rubric": [{"criterion_id": "core", "description": "Identifies the correct source"}],
}


def auth(owner: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(owner)}"}


async def make_note(client: AsyncClient, headers: dict[str, str]) -> tuple[str, str]:
    note = await client.post("/api/v1/notes", headers=headers, json={
        "title": "Synthetic note", "content_markdown": "Revision A: original source.",
    })
    assert note.status_code == 200, note.text
    base = f"/api/v1/notes/{note.json()['id']}"
    listed = await client.get(f"{base}/recall-drafts", headers=headers)
    assert listed.status_code == 200, listed.text
    return base, listed.json()["source_revision"]


@pytest.mark.asyncio
async def test_explicit_source_precondition_rejects_stale_create_edit_and_publish(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-precondition-{uuid.uuid4()}"
    headers = auth(owner)
    other = auth(f"note-other-{uuid.uuid4()}")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        base, prior = await make_note(client, headers)
        changed = await client.patch(base, headers=headers, json={"content_markdown": "Revision B: changed source."})
        assert changed.status_code == 200, changed.text
        listed = await client.get(f"{base}/recall-drafts", headers=headers)
        current = listed.json()["source_revision"]
        assert current != prior
        stale = await client.post(f"{base}/recall-drafts/manual", headers=headers,
                                  json={**QUESTION, "source_revision": prior})
        assert stale.status_code == 409, stale.text
        assert stale.json()["detail"]["code"] == "source_changed"
        assert (await client.get(f"{base}/recall-drafts", headers=headers)).json()["drafts"] == []
        invalid = await client.post(f"{base}/recall-drafts/manual", headers=headers,
                                    json={**QUESTION, "source_revision": "not-a-revision"})
        assert invalid.status_code == 422
        foreign = await client.post(f"{base}/recall-drafts/manual", headers=other,
                                    json={**QUESTION, "source_revision": current})
        assert foreign.status_code == 404
        saved = await client.post(f"{base}/recall-drafts/manual", headers=headers,
                                  json={**QUESTION, "source_revision": current})
        assert saved.status_code == 200, saved.text
        draft = saved.json()
        assert draft["source_revision"] == current
        draft_path = f"/api/v1/notes/recall-drafts/{draft['id']}"
        stale_edit = await client.put(draft_path, headers=headers,
                                      json={**QUESTION, "reference": "Different answer", "source_revision": prior})
        assert stale_edit.status_code == 409, stale_edit.text
        assert stale_edit.json()["detail"]["code"] == "source_changed"
        assert (await client.get(f"{base}/recall-drafts", headers=headers)).json()["drafts"] == [draft]
        stale_publish = await client.post(f"{draft_path}/publish", headers=headers, json={"source_revision": prior})
        assert stale_publish.status_code == 409, stale_publish.text
        assert stale_publish.json()["detail"]["code"] == "source_changed"
        async with SessionLocal() as db:
            assert await db.get(LearningObjective, f"note:{draft['id']}") is None
        edited = await client.put(draft_path, headers=headers,
                                  json={**QUESTION, "reference": "Checked answer", "source_revision": current})
        assert edited.status_code == 200, edited.text
        assert edited.json()["source_revision"] == current
        publish_results = await asyncio.gather(*(
            client.post(f"{draft_path}/publish", headers=headers, json={"source_revision": current})
            for _ in range(2)
        ))
        assert sorted(result.status_code for result in publish_results) == [200, 409]
        async with SessionLocal() as db:
            item = await db.scalar(select(ReviewItemVersion).where(ReviewItemVersion.item_id == f"note:{draft['id']}"))
            assert item is not None and item.source_revision == current
            assert item.reference_answer == "Checked answer"


@pytest.mark.asyncio
@pytest.mark.parametrize("operation", ["create", "edit", "publish"])
async def test_note_edit_serializes_before_old_revision_write(monkeypatch, operation) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-lock-first-{uuid.uuid4()}"
    headers = auth(owner)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        base, prior = await make_note(client, headers)
        saved = await client.post(f"{base}/recall-drafts/manual", headers=headers,
                                  json={**QUESTION, "source_revision": prior})
        assert saved.status_code == 200, saved.text
        draft = saved.json()
        draft_path = f"/api/v1/notes/recall-drafts/{draft['id']}"
        locked, attempted, release = asyncio.Event(), asyncio.Event(), asyncio.Event()
        original_lock = note_recall.lock_owned_note

        async def hold_note_edit(*args, **kwargs):
            note = await original_lock(*args, **kwargs)
            locked.set()
            await release.wait()
            return note

        async def mark_recall_lock(*args, **kwargs):
            attempted.set()
            return await original_lock(*args, **kwargs)

        monkeypatch.setattr(notes_routes, "lock_owned_note", hold_note_edit)
        monkeypatch.setattr(note_recall, "lock_owned_note", mark_recall_lock)
        edit = asyncio.create_task(client.patch(base, headers=headers,
                                                json={"content_markdown": "Revision B: changed source."}))
        write = None
        try:
            await asyncio.wait_for(locked.wait(), 3)
            if operation == "create":
                call = client.post(f"{base}/recall-drafts/manual", headers=headers,
                                   json={**QUESTION, "source_revision": prior})
            elif operation == "edit":
                call = client.put(draft_path, headers=headers,
                                  json={**QUESTION, "reference": "Old revision edit", "source_revision": prior})
            else:
                call = client.post(f"{draft_path}/publish", headers=headers, json={"source_revision": prior})
            write = asyncio.create_task(call)
            await asyncio.wait_for(attempted.wait(), 3)
            completed, _ = await asyncio.wait({write}, timeout=0.05)
            assert not completed, "recall write must wait for the note mutation's lock"
        finally:
            release.set()
            responses = await asyncio.wait_for(asyncio.gather(edit, *([write] if write else [])), 5)
        changed, rejected = responses
        assert changed.status_code == 200, changed.text
        assert rejected.status_code == 409, rejected.text
        assert rejected.json()["detail"]["code"] == "source_changed"
        listed = (await client.get(f"{base}/recall-drafts", headers=headers)).json()
        assert listed["source_revision"] != prior
        assert listed["drafts"] == [{**draft, "status": "stale"}]
        async with SessionLocal() as db:
            assert await db.get(LearningObjective, f"note:{draft['id']}") is None


@pytest.mark.asyncio
@pytest.mark.parametrize("mutation", ["edit", "delete"])
async def test_note_mutation_serializes_after_publication_and_invalidates_it(monkeypatch, mutation) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"note-publish-first-{uuid.uuid4()}"
    headers = auth(owner)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        base, revision = await make_note(client, headers)
        saved = await client.post(f"{base}/recall-drafts/manual", headers=headers,
                                  json={**QUESTION, "source_revision": revision})
        assert saved.status_code == 200, saved.text
        draft_id = saved.json()["id"]
        draft_path = f"/api/v1/notes/recall-drafts/{draft_id}"
        locked, attempted, release = asyncio.Event(), asyncio.Event(), asyncio.Event()
        original_publish_lock = note_recall.lock_draft_source
        original_note_lock = notes_routes.lock_owned_note

        async def hold_publication(*args, **kwargs):
            pair = await original_publish_lock(*args, **kwargs)
            locked.set()
            await release.wait()
            return pair

        async def mark_note_lock(*args, **kwargs):
            attempted.set()
            return await original_note_lock(*args, **kwargs)

        monkeypatch.setattr(note_recall, "lock_draft_source", hold_publication)
        monkeypatch.setattr(notes_routes, "lock_owned_note", mark_note_lock)
        publish = asyncio.create_task(client.post(f"{draft_path}/publish", headers=headers,
                                                  json={"source_revision": revision}))
        mutate = None
        try:
            await asyncio.wait_for(locked.wait(), 3)
            call = (client.patch(base, headers=headers, json={"content_markdown": "Revision B: changed source."})
                    if mutation == "edit" else client.delete(base, headers=headers))
            mutate = asyncio.create_task(call)
            await asyncio.wait_for(attempted.wait(), 3)
            completed, _ = await asyncio.wait({mutate}, timeout=0.05)
            assert not completed, "note mutation must wait for publication's note lock"
        finally:
            release.set()
            responses = await asyncio.wait_for(asyncio.gather(publish, *([mutate] if mutate else [])), 5)
        published, changed = responses
        assert published.status_code == 200, published.text
        assert changed.status_code == 200, changed.text
        async with SessionLocal() as db:
            draft = await db.get(NoteRecallDraft, draft_id)
            item = await db.scalar(select(ReviewItemVersion).where(ReviewItemVersion.item_id == f"note:{draft_id}"))
            state = await db.scalar(select(ReviewState).where(ReviewState.objective_id == f"note:{draft_id}"))
            assert draft is not None and draft.status == ("stale" if mutation == "edit" else "deleted_source")
            assert item is not None and item.publication_status == "suspended"
            assert state is not None and state.status == "suspended"
            if mutation == "delete":
                assert draft.note_id is None and draft.prompt is None and draft.source_excerpt is None
                assert item.source_id is None and item.source_revision is None and item.source_excerpt is None
