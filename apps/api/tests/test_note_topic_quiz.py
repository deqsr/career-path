import json
import uuid

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app


@pytest.mark.asyncio
async def test_topic_quiz_covers_every_owned_note_and_excludes_other_topics(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"topic-owner-{uuid.uuid4()}"
    stranger = f"topic-stranger-{uuid.uuid4()}"
    owner_headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    stranger_headers = {"Authorization": f"Bearer {create_access_token(stranger)}"}
    seen_batches = []

    async def fake_completion(_connection, messages, _settings):
        sources = json.loads(messages[1]["content"])["notes"]
        seen_batches.append(sources)
        return json.dumps({"questions": [{
            "source_note_id": source["source_note_id"],
            "source_quote": source["content"][:30],
            "prompt": f"Що поверне конкретний приклад з {source['title']}?",
            "options": ["Перший", "Другий", "Третій", "Четвертий"],
            "correct_index": 0,
            "explanation": "Це випливає з тексту відповідної нотатки.",
        } for source in sources]})

    monkeypatch.setattr("app.services.note_topic_quiz.request_completion", fake_completion)
    payload = {"node_id": "python-core", "ai_connection": {
        "api_base_url": "https://example.com/v1", "model": "model", "api_key": "secret"}}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        wanted = set()
        for index in range(6):
            response = await client.post("/api/v1/notes", headers=owner_headers, json={
                "title": f"Тема {index}", "node_id": "python-core",
                "content_markdown": f"Конкретний приклад {index}: результат залежить від значення.",
            })
            wanted.add(response.json()["id"])
        lesson_note = await client.post("/api/v1/notes", headers=owner_headers, json={
            "title": "Коротка нотатка уроку", "lesson_id": "lesson-python-core-1",
            "content_markdown": "int('8')",
        })
        wanted.add(lesson_note.json()["id"])
        await client.post("/api/v1/notes", headers=owner_headers, json={
            "title": "Інша тема", "node_id": "engineering-habits", "content_markdown": "Зміст іншої теми достатньої довжини."})
        await client.post("/api/v1/notes", headers=stranger_headers, json={
            "title": "Чужа", "node_id": "python-core", "content_markdown": "Секретний матеріал іншого користувача."})
        response = await client.post("/api/v1/notes/topic-quiz", headers=owner_headers, json=payload)
        lesson_response = await client.post("/api/v1/notes/topic-quiz", headers=owner_headers, json={
            **payload, "node_id": None, "lesson_id": "lesson-python-core-1",
        })
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["source_count"] == 7
    assert {question["source_note_id"] for question in result["questions"]} == wanted
    assert all(question["source_quote"] for question in result["questions"])
    assert lesson_response.status_code == 200, lesson_response.text
    assert {question["source_note_id"] for question in lesson_response.json()["questions"]} == wanted
    assert sorted(len(batch) for batch in seen_batches) == [3, 3, 4, 4]


@pytest.mark.asyncio
async def test_topic_quiz_rejects_incomplete_ai_response(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"topic-owner-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}

    async def missing_question(_connection, _messages, _settings):
        return json.dumps({"questions": []})

    monkeypatch.setattr("app.services.note_topic_quiz.request_completion", missing_question)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        await client.post("/api/v1/notes", headers=headers, json={
            "title": "Списки", "node_id": "python-core",
            "content_markdown": "Список змінюється після виклику append і зберігає порядок.",
        })
        response = await client.post("/api/v1/notes/topic-quiz", headers=headers, json={
            "node_id": "python-core", "ai_connection": {
                "api_base_url": "https://example.com/v1", "model": "model", "api_key": "secret"},
        })
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "generation_unavailable"


@pytest.mark.asyncio
async def test_topic_quiz_rejects_quote_not_present_in_note(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"topic-owner-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}

    async def invented_quote(_connection, messages, _settings):
        note_id = json.loads(messages[1]["content"])["notes"][0]["source_note_id"]
        return json.dumps({"questions": [{
            "source_note_id": note_id,
            "source_quote": "Цього твердження в нотатці немає.",
            "prompt": "Що відбувається з наявним списком після append?",
            "options": ["Змінюється", "Зникає", "Стає кортежем", "Не змінюється"],
            "correct_index": 0,
            "explanation": "Метод append змінює наявний список.",
        }]})

    monkeypatch.setattr("app.services.note_topic_quiz.request_completion", invented_quote)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        await client.post("/api/v1/notes", headers=headers, json={
            "title": "Списки", "node_id": "python-core",
            "content_markdown": "Метод append змінює наявний список.",
        })
        response = await client.post("/api/v1/notes/topic-quiz", headers=headers, json={
            "node_id": "python-core", "ai_connection": {
                "api_base_url": "https://example.com/v1", "model": "model", "api_key": "secret"},
        })
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "generation_unavailable"


@pytest.mark.asyncio
async def test_topic_quiz_stops_model_calls_after_a_failed_pair(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    owner = f"topic-owner-{uuid.uuid4()}"
    headers = {"Authorization": f"Bearer {create_access_token(owner)}"}
    calls = 0

    async def incomplete_response(_connection, _messages, _settings):
        nonlocal calls
        calls += 1
        return json.dumps({"questions": []})

    monkeypatch.setattr("app.services.note_topic_quiz.request_completion", incomplete_response)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        for index in range(12):
            await client.post("/api/v1/notes", headers=headers, json={
                "title": f"Note {index}", "node_id": "python-core",
                "content_markdown": f"Concrete learning material number {index}.",
            })
        response = await client.post("/api/v1/notes/topic-quiz", headers=headers, json={
            "node_id": "python-core", "ai_connection": {
                "api_base_url": "https://example.com/v1", "model": "model", "api_key": "secret"},
        })
    assert response.status_code == 503
    assert 1 <= calls <= 2
