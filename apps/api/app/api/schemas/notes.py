from datetime import datetime

from pydantic import BaseModel, Field


class NoteInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_markdown: str = Field(min_length=1, max_length=50_000)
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
    content_markdown: str | None = Field(default=None, min_length=1, max_length=50_000)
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
