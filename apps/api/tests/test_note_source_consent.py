"""Provider-free synthetic source-consent tests; mocked notes and model only."""

import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.api.schemas.notes import NoteRecallGenerateInput, NoteTopicQuizInput
from app.api.schemas.retention import AIConnection
from app.services import note_recall, note_topic_quiz


def connection() -> AIConnection:
    return AIConnection(api_base_url="https://provider.example.invalid/v1", model="fixture", api_key="synthetic-key")


def note_fixture(note_id: str, content: str):
    return SimpleNamespace(id=note_id, title="Fixture note", content_markdown=content,
                           lesson_id=None, node_id="python-core", user_id="fixture-owner")


def test_consent_and_digest_required_in_both_schemas():
    for schema, values in ((NoteRecallGenerateInput, {"count": 3}), (NoteTopicQuizInput, {"node_id": "python-core"})):
        with pytest.raises(ValidationError):
            schema(**values, ai_connection=connection())
        with pytest.raises(ValidationError):
            schema(**values, consent=False, preview_digest="a" * 64, ai_connection=connection())
        valid = schema(**values, consent=True, preview_digest="a" * 64, ai_connection=connection())
        assert "ai_connection" not in valid.model_dump()


@pytest.mark.asyncio
async def test_recall_exact_preview_and_stale_digest_never_calls_model(monkeypatch):
    note = note_fixture("private-note-id", "first approved content " * 1000)

    async def owned(*args):
        return note

    calls = []

    async def completion(_connection, messages, _settings):
        calls.append(messages[1]["content"])
        return json.dumps({"questions": []})

    monkeypatch.setattr(note_recall, "owned_note", owned)
    monkeypatch.setattr(note_recall, "request_completion", completion)
    preview = await note_recall.preview_recall_source(None, "fixture-owner", note.id, 3)
    assert preview["scope"] == "single_note" and preview["count"] == 3
    assert preview["source"] == {"title": note.title, "content": note.content_markdown[:12000], "truncated": True}
    assert not calls and "private-note-id" not in str(preview)
    with pytest.raises(HTTPException) as stale_count:
        await note_recall.generate_drafts(None, "fixture-owner", note.id, 2, connection(),
                                          preview_digest=preview["preview_digest"])
    assert stale_count.value.status_code == 409 and not calls
    with pytest.raises(HTTPException) as unavailable:
        await note_recall.generate_drafts(None, "fixture-owner", note.id, 3, connection(),
                                          preview_digest=preview["preview_digest"])
    assert unavailable.value.status_code == 503
    assert calls == [f"Count: 3\nNote title: {note.title}\nNote content:\n{preview['source']['content']}"]
    note.content_markdown = "changed after preview " * 1000
    with pytest.raises(HTTPException) as stale_content:
        await note_recall.generate_drafts(None, "fixture-owner", note.id, 3, connection(),
                                          preview_digest=preview["preview_digest"])
    assert stale_content.value.status_code == 409 and len(calls) == 1


@pytest.mark.asyncio
async def test_topic_aliases_and_exact_preview_only(monkeypatch):
    first = note_fixture("stable-private-note-a", "Approved first content " * 500)
    second = note_fixture("stable-private-note-b", "Approved second content with example.")
    notes = [first, second]

    async def owned(*args):
        return "python-core", notes, notes

    calls = []

    async def completion(_connection, messages, _settings):
        payload = json.loads(messages[1]["content"])["notes"]
        calls.extend(payload)
        return json.dumps({"questions": [{
            "source_label": source["source_label"], "source_quote": source["content"][:15],
            "prompt": "What does this example verify?",
            "options": ["One", "Two", "Three", "Four"], "correct_index": 0,
            "explanation": "Based on the approved excerpt.",
        } for source in payload]})

    monkeypatch.setattr(note_topic_quiz, "_topic_notes", owned)
    monkeypatch.setattr(note_topic_quiz, "request_completion", completion)
    preview = await note_topic_quiz.preview_topic_sources(None, "fixture-owner", node_id="python-core", lesson_id=None)
    assert preview["scope"] == "module_notes" and preview["source_count"] == 2 and not calls
    assert preview["sources"][0]["truncated"] and len(preview["sources"][0]["content"]) == 5000
    assert "stable-private-note" not in str(preview)
    result = await note_topic_quiz.generate_topic_quiz(None, "fixture-owner", node_id="python-core", lesson_id=None,
                                                      connection=connection(), preview_digest=preview["preview_digest"])
    assert calls == [{key: source[key] for key in ("source_label", "title", "content")} for source in preview["sources"]]
    assert "stable-private-note" not in str(calls)
    assert {question["source_note_id"] for question in result["questions"]} == {first.id, second.id}
    assert all("source_label" not in question for question in result["questions"])
    notes.reverse()
    with pytest.raises(HTTPException) as stale:
        await note_topic_quiz.generate_topic_quiz(None, "fixture-owner", node_id="python-core", lesson_id=None,
                                                  connection=connection(), preview_digest=preview["preview_digest"])
    assert stale.value.status_code == 409 and len(calls) == 2
