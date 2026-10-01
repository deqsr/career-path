from datetime import datetime

from pydantic import BaseModel, Field


class ProgressInput(BaseModel):
    status: str = Field(pattern="^(not_started|in_progress|completed)$")
    self_rating: int | None = Field(default=None, ge=0, le=5)
    submitted_code: str | None = Field(default=None, max_length=50000)


class LessonStepOut(BaseModel):
    id: str
    title: str
    content_markdown: str
    code_example: str | None = None
    step_order: int
    micro_task: dict | None = None


class LessonDetailOut(BaseModel):
    id: str
    title: str
    outcome: str
    content_markdown: str
    steps: list[LessonStepOut]
    node_id: str | None = None
    recommended_tasks: list[dict] = []


class TaskDetailOut(BaseModel):
    id: str
    title: str
    brief: str
    task_kind: str
    estimated_minutes: int | None = None
    acceptance_criteria: str
    starter_code: str | None = None
    solution_tests: str | None = None
    status: str
    hints_used: int
    prerequisites: list[dict] = []


class TaskHintOut(BaseModel):
    hint_level: int
    content: str


class ReviewCardOut(BaseModel):
    id: str
    source_id: str
    source_type: str
    question_title: str
    due_at: datetime
    ease_factor: float
    interval_days: int


class ReviewSubmitInput(BaseModel):
    card_id: str
    quality: int = Field(ge=0, le=5)
