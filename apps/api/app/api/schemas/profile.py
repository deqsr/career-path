from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.api.schemas.retention import AIConnection


class CompetencyItem(BaseModel):
    skill: str
    score: float
    max_score: float = 10.0
    status: str = "good"  # strong, confident, good, average, growth, untested
    details: str = ""


class StrengthItem(BaseModel):
    title: str
    desc: str
    evidence: str = ""


class BottleneckItem(BaseModel):
    title: str
    severity: str = "medium"  # high, medium, low
    desc: str
    remedy: str = ""


class TheoryTopicItem(BaseModel):
    topic: str
    status: str = "completed"
    grade: str = "🟢 Опановано"


class TheoryMastery(BaseModel):
    completed_topics: list[TheoryTopicItem] = Field(default_factory=list)
    in_progress_milestone: str = ""
    next_theoretical_step: str = ""


class ActionPlanItem(BaseModel):
    step: int
    title: str
    desc: str


class EvaluationSummary(BaseModel):
    id: str
    version_title: str
    evaluator_name: str
    evaluator_type: str
    overall_score: float | None
    current_level_label: str
    created_at: datetime


class EvaluationDetail(BaseModel):
    id: str
    user_id: str
    evaluator_type: str
    evaluator_name: str
    version_title: str
    overall_score: float | None
    current_level_label: str
    summary: str
    radar_competencies: list[CompetencyItem] = Field(default_factory=list)
    strengths: list[StrengthItem] = Field(default_factory=list)
    bottlenecks: list[BottleneckItem] = Field(default_factory=list)
    theory_mastery: TheoryMastery = Field(default_factory=TheoryMastery)
    action_plan: list[ActionPlanItem] = Field(default_factory=list)
    full_report_markdown: str = ""
    created_at: datetime


class StudentStats(BaseModel):
    completed_tasks_count: int
    total_tasks_count: int
    completed_lessons_count: int
    total_lessons_count: int
    readiness_percent: int | None
    xp: int
    level: int


class ProfileResponse(BaseModel):
    user_id: str
    email: str
    level: int
    xp: int
    stats: StudentStats
    latest_evaluation: EvaluationDetail | None = None
    evaluations_history: list[EvaluationSummary] = Field(default_factory=list)


class GenerateEvaluationInput(BaseModel):
    ai_connection: AIConnection | None = Field(default=None, exclude=True)
    ai_report_kind: Literal["question", "action_narrative"] = "question"
    focus_notes: str | None = Field(default=None, max_length=2000)
    evaluator_name: str | None = None
