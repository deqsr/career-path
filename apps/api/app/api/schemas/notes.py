from datetime import datetime

from pydantic import BaseModel, Field


class NoteInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_markdown: str = Field(min_length=1, max_length=20_000)
    node_id: str | None = Field(default=None, max_length=64)


class NoteOut(BaseModel):
    id: str
    title: str
    content_markdown: str
    node_id: str | None = None
    updated_at: datetime


class NoteUpdateInput(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content_markdown: str | None = Field(default=None, min_length=1, max_length=20_000)
    node_id: str | None = Field(default=None, max_length=64)
