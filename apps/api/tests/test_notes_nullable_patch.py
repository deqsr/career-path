import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException

from app.api.routes import notes
from app.api.schemas.notes import NoteUpdateInput


def run_patch(data, owner="owner"):
    row = SimpleNamespace(id="id", user_id="owner", title="t", content_markdown="c",
                          node_id="n", lesson_id="l", task_id="t", tags=[], is_pinned=False,
                          updated_at=None)
    session = AsyncMock()
    with (patch.object(notes, "lock_owned_note", new=AsyncMock(return_value=row)),
          patch.object(notes, "note_revision", return_value="same")):
        return asyncio.run(notes.update_note("id", NoteUpdateInput(**data), owner, session))


@pytest.mark.parametrize("field", ["node_id", "lesson_id", "task_id"])
def test_explicit_null_only_clears_supplied_relation(field):
    receipt = run_patch({field: None})
    for key, initial in {"node_id": "n", "lesson_id": "l", "task_id": "t"}.items():
        assert receipt[key] == (None if key == field else initial)


def test_omitted_relations_preserved():
    assert run_patch({"title": "changed"})["node_id"] == "n"


def test_foreign_note_cannot_be_cleared():
    with pytest.raises(HTTPException) as exc:
        run_patch({"node_id": None}, "other")
    assert exc.value.status_code == 404
