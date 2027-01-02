from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.api.schemas.retention import AIConnection


class NoteInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_markdown: str = Field(default="", max_length=50_000)
    node_id: str | None = Field(default=None, max_length=64)
    lesson_id: str | None = Field(default=None, max_length=64)
    task_id: str | None = Field(default=None, max_length=64)
    tags: list[str] = Field(default_factory=list)
    is_pinned: bool = Field(default=False)


class NoteOut(BaseModel):
    id: str
    title: str
    content_markdown: str
    node_id: str | None = None
    lesson_id: str | None = None
    task_id: str | None = None
    tags: list[str] = Field(default_factory=list)
    is_pinned: bool = False
    updated_at: datetime


class NoteUpdateInput(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content_markdown: str | None = Field(default=None, max_length=50_000)
    node_id: str | None = Field(default=None, max_length=64)
    lesson_id: str | None = Field(default=None, max_length=64)
    task_id: str | None = Field(default=None, max_length=64)
    tags: list[str] | None = None
    is_pinned: bool | None = None


class NoteQuizQuestion(BaseModel):
    id: str
    prompt: str
    options: list[str]
    correct_index: int
    explanation: str


class NoteQuizResponse(BaseModel):
    questions: list[NoteQuizQuestion]
    active_recall_rationale: str
    note_id: str | None = None


class NoteRecallGenerateInput(BaseModel):
    count: int = Field(default=3, ge=1, le=5)
    consent: Literal[True]
    preview_digest: str = Field(pattern=r"^[0-9a-f]{64}$")
    ai_connection: AIConnection = Field(exclude=True)


class NoteTopicQuizInput(BaseModel):
    node_id: str | None = Field(default=None, max_length=64)
    lesson_id: str | None = Field(default=None, max_length=64)
    consent: Literal[True]
    preview_digest: str = Field(pattern=r"^[0-9a-f]{64}$")
    ai_connection: AIConnection = Field(exclude=True)


class NoteRecallDraftInput(BaseModel):
    prompt: str = Field(min_length=1, max_length=8000)
    reference: str = Field(min_length=1, max_length=8000)
    rubric: list[dict] = Field(min_length=1, max_length=5)

    @model_validator(mode="after")
    def valid_rubric(self) -> "NoteRecallDraftInput":
        if not self.prompt.strip() or not self.reference.strip():
            raise ValueError("Question and reference must contain non-whitespace content")
        ids = [entry.get("criterion_id") for entry in self.rubric]
        if any(not isinstance(value, str) or not value.strip() for value in ids) or len(ids) != len(set(ids)):
            raise ValueError("Rubric criterion IDs must be unique and nonempty")
        if any(not isinstance(entry.get("description"), str) or not entry["description"].strip()
               for entry in self.rubric):
            raise ValueError("Each rubric criterion needs a description")
        return self


class NoteRecallManualInput(NoteRecallDraftInput):
    # Older clients may still save unreviewed drafts without a source receipt.
    # Revision-aware clients must send the exact source they displayed.
    source_revision: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")


class NoteRecallPublishInput(BaseModel):
    source_revision: str = Field(pattern=r"^[0-9a-f]{64}$")


class NoteRecallReconcileInput(NoteRecallDraftInput):
    source_revision: str = Field(pattern=r"^[0-9a-f]{64}$")
