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
    card_kind: str = "theory"
    challenge_type: str | None = None
    source_id: str
    node_id: str | None = None
    prompt: str
    model_answer: str | None = None
    explanation: str | None = None
    options: list[str] | None = None
    key_points: list[str] | None = None
    code_starter: str | None = None
    code_test: str | None = None
    ease_factor: float
    interval_days: int
    repetitions: int = 0
    lapses: int = 0
    due_at: datetime
    last_reviewed_at: datetime | None = None


class ReviewSessionResponse(BaseModel):
    cards: list[ReviewCardOut]
    total_due: int
    in_session_relearning: int = 0


class ReviewSubmitInput(BaseModel):
    card_id: str
    rating: int = Field(default=3, ge=1, le=4, description="1=Again, 2=Hard, 3=Good, 4=Easy")
    quality: int | None = Field(default=None, ge=0, le=5, description="Backwards compatible 0-5 rating")
    duration_seconds: int = Field(default=0, ge=0)


class ReviewSubmitResult(BaseModel):
    status: str
    card_id: str
    interval_days: int
    next_review: datetime
    repetitions: int
    relearn_in_session: bool
    xp_awarded: int


class ReviewStatsOut(BaseModel):
    total_cards: int
    due_today: int
    mastered: int
    retention_rate: float
    cards_by_kind: dict[str, int] = {}


class ReviewSyncOut(BaseModel):
    new_cards_created: int
    total_cards: int
