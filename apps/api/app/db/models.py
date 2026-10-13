import uuid
from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def uuid_str() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    xp: Mapped[int] = mapped_column(Integer, default=0)
    level: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class RoadmapNode(Base):
    __tablename__ = "roadmap_nodes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    summary: Mapped[str] = mapped_column(Text)
    sequence: Mapped[int] = mapped_column(Integer, unique=True)
    estimated_hours: Mapped[int] = mapped_column(Integer)
    prerequisites: Mapped[list[str]] = mapped_column(JSON, default=list)
    market_relevance: Mapped[str] = mapped_column(Text)


class Lesson(Base):
    __tablename__ = "lessons"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    node_id: Mapped[str] = mapped_column(ForeignKey("roadmap_nodes.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    outcome: Mapped[str] = mapped_column(Text)
    content_markdown: Mapped[str] = mapped_column(Text)
    sequence: Mapped[int] = mapped_column(Integer)


class LearningTask(Base):
    __tablename__ = "learning_tasks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    node_id: Mapped[str] = mapped_column(ForeignKey("roadmap_nodes.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    brief: Mapped[str] = mapped_column(Text)
    task_kind: Mapped[str] = mapped_column(String(32))
    estimated_minutes: Mapped[int] = mapped_column(Integer)
    acceptance_criteria: Mapped[list[str]] = mapped_column(JSON, default=list)
    starter_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    solution_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    solution_explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    sequence: Mapped[int] = mapped_column(Integer)
    prerequisites: Mapped[list[dict]] = mapped_column(JSON, default=list)
    target_lesson_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    bonus_xp: Mapped[int] = mapped_column(Integer, default=50)
    decomposition_steps: Mapped[list[str]] = mapped_column(JSON, default=list)


class UserLessonProgress(Base):
    __tablename__ = "user_lesson_progress"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson_progress"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    lesson_id: Mapped[str] = mapped_column(ForeignKey("lessons.id"), index=True)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    step_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class UserTaskProgress(Base):
    __tablename__ = "user_task_progress"
    __table_args__ = (UniqueConstraint("user_id", "task_id", name="uq_user_task_progress"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    task_id: Mapped[str] = mapped_column(ForeignKey("learning_tasks.id"), index=True)
    status: Mapped[str] = mapped_column(String(24), default="not_started")
    self_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    submitted_code: Mapped[str | None] = mapped_column(Text, nullable=True)


class QuizQuestion(Base):
    __tablename__ = "quiz_questions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    node_id: Mapped[str] = mapped_column(ForeignKey("roadmap_nodes.id"), index=True)
    prompt: Mapped[str] = mapped_column(Text)
    options: Mapped[list[str]] = mapped_column(JSON)
    correct_index: Mapped[int] = mapped_column(Integer)
    explanation: Mapped[str] = mapped_column(Text)
    difficulty: Mapped[int] = mapped_column(Integer, default=1)


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    node_id: Mapped[str] = mapped_column(String(64), index=True)
    score: Mapped[float] = mapped_column(Float)
    answers: Mapped[dict[str, int]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ReviewCard(Base):
    __tablename__ = "review_cards"
    __table_args__ = (UniqueConstraint("user_id", "source_id", name="uq_user_review_source"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    source_id: Mapped[str] = mapped_column(String(64), index=True)
    card_kind: Mapped[str] = mapped_column(String(32), default="theory", index=True)
    challenge_type: Mapped[str | None] = mapped_column(String(32), nullable=True)
    node_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    prompt: Mapped[str] = mapped_column(Text, default="")
    model_answer: Mapped[str | None] = mapped_column(Text, nullable=True)
    explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    options: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    key_points: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    code_starter: Mapped[str | None] = mapped_column(Text, nullable=True)
    code_test: Mapped[str | None] = mapped_column(Text, nullable=True)
    ease_factor: Mapped[float] = mapped_column(Float, default=2.5)
    interval_days: Mapped[int] = mapped_column(Integer, default=0)
    repetitions: Mapped[int] = mapped_column(Integer, default=0)
    lapses: Mapped[int] = mapped_column(Integer, default=0)
    due_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
    last_reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class ReviewLog(Base):
    __tablename__ = "review_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    card_id: Mapped[str] = mapped_column(ForeignKey("review_cards.id"), index=True)
    rating: Mapped[int] = mapped_column(Integer)
    old_interval_days: Mapped[int] = mapped_column(Integer, default=0)
    new_interval_days: Mapped[int] = mapped_column(Integer, default=0)
    review_duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Note(Base):
    __tablename__ = "notes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    node_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    lesson_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    task_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    title: Mapped[str] = mapped_column(String(200))
    content_markdown: Mapped[str] = mapped_column(Text)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    source_type: Mapped[str] = mapped_column(String(32))
    source_id: Mapped[str] = mapped_column(String(64), index=True)
    content: Mapped[str] = mapped_column(Text)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(384), nullable=True)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)


class LessonStep(Base):
    __tablename__ = "lesson_steps"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    lesson_id: Mapped[str] = mapped_column(ForeignKey("lessons.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    content_markdown: Mapped[str] = mapped_column(Text)
    code_example: Mapped[str | None] = mapped_column(Text, nullable=True)
    step_order: Mapped[int] = mapped_column(Integer)
    micro_task: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class TaskHint(Base):
    __tablename__ = "task_hints"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    task_id: Mapped[str] = mapped_column(ForeignKey("learning_tasks.id"), index=True)
    hint_level: Mapped[int] = mapped_column(Integer)  # 1=direction, 2=specific, 3=near-solution
    content: Mapped[str] = mapped_column(Text)


class UserHintUsage(Base):
    __tablename__ = "user_hint_usage"
    __table_args__ = (UniqueConstraint("user_id", "hint_id", name="uq_user_hint"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    hint_id: Mapped[str] = mapped_column(ForeignKey("task_hints.id"), index=True)
    revealed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class InterviewQuestion(Base):
    __tablename__ = "interview_questions"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    category: Mapped[str] = mapped_column(String(64))  # python, sql, api, system-design, behavioral
    question: Mapped[str] = mapped_column(Text)
    model_answer: Mapped[str] = mapped_column(Text)
    difficulty: Mapped[int] = mapped_column(Integer, default=1)  # 1=junior, 2=mid consideration
    node_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    grade: Mapped[str] = mapped_column(String(32), default="Junior")  # Junior, Strong Junior
    company_type: Mapped[str | None] = mapped_column(String(64), nullable=True)
    key_points: Mapped[list[str]] = mapped_column(JSON, default=list)
    red_flags: Mapped[list[str]] = mapped_column(JSON, default=list)
    star_example: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class UserActivity(Base):
    __tablename__ = "user_activities"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    activity_type: Mapped[str] = mapped_column(
        String(32)
    )  # lesson_view, task_attempt, quiz_attempt, review_session, mentor_chat, interview_practice
    reference_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class MentorConversation(Base):
    __tablename__ = "mentor_conversations"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    node_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    task_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    messages: Mapped[list[dict]] = mapped_column(JSON, default=list)  # [{role, content, timestamp}]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class XPTransaction(Base):
    __tablename__ = "xp_transactions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    amount: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str] = mapped_column(String(128))
    source_type: Mapped[str] = mapped_column(
        String(32)
    )  # task, quiz, review, interview, reinforcement
    source_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ReinforcementTask(Base):
    __tablename__ = "reinforcement_tasks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    node_id: Mapped[str] = mapped_column(ForeignKey("roadmap_nodes.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    prompt: Mapped[str] = mapped_column(Text)
    task_kind: Mapped[str] = mapped_column(String(32), default="code")  # code, quiz, analysis
    starter_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    solution_criteria: Mapped[list[str]] = mapped_column(JSON, default=list)
    bonus_xp: Mapped[int] = mapped_column(Integer, default=30)
    cooldown_days: Mapped[int] = mapped_column(Integer, default=7)


class UserReinforcementProgress(Base):
    __tablename__ = "user_reinforcement_progress"
    __table_args__ = (
        UniqueConstraint("user_id", "reinforcement_task_id", name="uq_user_reinforcement"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    reinforcement_task_id: Mapped[str] = mapped_column(
        ForeignKey("reinforcement_tasks.id"), index=True
    )
    completed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    xp_awarded: Mapped[int] = mapped_column(Integer, default=30)


class StudentEvaluation(Base):
    __tablename__ = "student_evaluations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    evaluator_type: Mapped[str] = mapped_column(
        String(32), default="human_mentor"
    )  # human_mentor, ai_mentor, hybrid
    evaluator_name: Mapped[str] = mapped_column(String(128), default="Tech Lead & AI Mentor")
    version_title: Mapped[str] = mapped_column(String(200))
    overall_score: Mapped[float] = mapped_column(Float)
    current_level_label: Mapped[str] = mapped_column(String(64))
    summary: Mapped[str] = mapped_column(Text)
    radar_competencies: Mapped[list[dict]] = mapped_column(JSON, default=list)
    strengths: Mapped[list[dict]] = mapped_column(JSON, default=list)
    bottlenecks: Mapped[list[dict]] = mapped_column(JSON, default=list)
    theory_mastery: Mapped[dict] = mapped_column(JSON, default=dict)
    action_plan: Mapped[list[dict]] = mapped_column(JSON, default=list)
    full_report_markdown: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


# All tables below belong to migration 0003.  The legacy startup create_all path
# deliberately excludes them; deploying the feature requires an explicit upgrade.
class LearningObjective(Base):
    __tablename__ = "learning_objectives"
    __table_args__ = {"info": {"retention": True}}
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    lesson_id: Mapped[str | None] = mapped_column(
        ForeignKey("lessons.id"), nullable=True, index=True
    )
    owner_user_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(200))
    priority: Mapped[int] = mapped_column(Integer, default=0)
    prerequisite_lesson_ids: Mapped[list[str]] = mapped_column(JSON, default=list)
    content_revision: Mapped[int] = mapped_column(Integer, default=1)


class ReviewItemVersion(Base):
    __tablename__ = "review_item_versions"
    __table_args__ = (
        UniqueConstraint("item_id", "version", name="uq_review_item_version"),
        CheckConstraint("version >= 1", name="ck_review_item_version_positive"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    item_id: Mapped[str] = mapped_column(String(64), index=True)
    version: Mapped[int] = mapped_column(Integer)
    objective_id: Mapped[str] = mapped_column(ForeignKey("learning_objectives.id"), index=True)
    kind: Mapped[str] = mapped_column(String(24))
    variant_family_id: Mapped[str] = mapped_column(String(64))
    prompt_markdown: Mapped[str] = mapped_column(Text)
    response_spec: Mapped[dict] = mapped_column(JSON, default=dict)
    rubric: Mapped[list[dict]] = mapped_column(JSON, default=list)
    reference_answer: Mapped[str] = mapped_column(Text)
    explanation: Mapped[str] = mapped_column(Text)
    misconceptions: Mapped[list[dict]] = mapped_column(JSON, default=list)
    required_lesson_ids: Mapped[list[str]] = mapped_column(JSON, default=list)
    estimated_seconds: Mapped[int] = mapped_column(Integer)
    practice_only: Mapped[bool] = mapped_column(Boolean, default=False)
    publication_status: Mapped[str] = mapped_column(String(24), default="draft")
    semantic_hash: Mapped[str] = mapped_column(String(64))
    runtime_version: Mapped[str | None] = mapped_column(String(16), nullable=True)
    source_type: Mapped[str] = mapped_column(String(24))
    source_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_revision: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    owner_user_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    verified_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CatalogLessonPublication(Base):
    __tablename__ = "catalog_lesson_publications"
    __table_args__ = {"info": {"retention": True}}
    lesson_id: Mapped[str] = mapped_column(ForeignKey("lessons.id"), primary_key=True)
    catalog_revision: Mapped[int] = mapped_column(Integer)
    editorial_status: Mapped[str] = mapped_column(String(24))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ReviewState(Base):
    __tablename__ = "review_states"
    __table_args__ = (
        UniqueConstraint("user_id", "objective_id", name="uq_review_state_user_objective"),
        CheckConstraint("ease_factor >= 1.3 AND ease_factor <= 3.0", name="ck_review_state_ef"),
        CheckConstraint(
            "interval_days >= 0 AND repetitions >= 0 AND lapses >= 0 AND consecutive_failures >= 0",
            name="ck_review_state_counters",
        ),
        CheckConstraint(
            "missed_selection_count >= 0 AND missed_selection_count <= 10",
            name="ck_review_state_missed",
        ),
        Index("ix_review_states_user_due", "user_id", "due_at"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    objective_id: Mapped[str] = mapped_column(ForeignKey("learning_objectives.id"))
    active_content_revision: Mapped[int] = mapped_column(Integer, default=1)
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    due_cycle: Mapped[str] = mapped_column(String(36), default=uuid_str)
    ease_factor: Mapped[float] = mapped_column(Float, default=2.5)
    interval_days: Mapped[int] = mapped_column(Integer, default=0)
    repetitions: Mapped[int] = mapped_column(Integer, default=0)
    lapses: Mapped[int] = mapped_column(Integer, default=0)
    consecutive_failures: Mapped[int] = mapped_column(Integer, default=0)
    missed_selection_count: Mapped[int] = mapped_column(Integer, default=0)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    status: Mapped[str] = mapped_column(String(24), default="new")
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    origin: Mapped[str] = mapped_column(String(16), default="native")


class ReviewSession(Base):
    __tablename__ = "review_sessions"
    __table_args__ = (
        CheckConstraint("version >= 1", name="ck_review_session_version"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    mode: Mapped[str] = mapped_column(String(16))
    budget_seconds: Mapped[int] = mapped_column(Integer)
    timezone: Mapped[str] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(16), default="active")
    version: Mapped[int] = mapped_column(Integer, default=1)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SessionStep(Base):
    __tablename__ = "session_steps"
    __table_args__ = (
        UniqueConstraint("session_id", "ordinal", name="uq_session_step_ordinal"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    session_id: Mapped[str] = mapped_column(ForeignKey("review_sessions.id"), index=True)
    ordinal: Mapped[int] = mapped_column(Integer)
    review_state_id: Mapped[str | None] = mapped_column(
        ForeignKey("review_states.id"), nullable=True
    )
    item_id: Mapped[str] = mapped_column(String(64))
    item_version: Mapped[int] = mapped_column(Integer)
    due_cycle: Mapped[str | None] = mapped_column(String(36), nullable=True)
    variant_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    expected_seconds: Mapped[int] = mapped_column(Integer)
    retry_of_step_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="queued")
    draft_payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    draft_duration_seconds: Mapped[int] = mapped_column(Integer, default=0)


class RetentionAttempt(Base):
    __tablename__ = "retention_attempts"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key", name="uq_retention_attempt_key"),
        UniqueConstraint("step_id", name="uq_retention_attempt_step"),
        CheckConstraint(
            "active_duration_seconds >= 0 AND active_duration_seconds <= 3600",
            name="ck_retention_attempt_duration",
        ),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("review_sessions.id"), index=True)
    step_id: Mapped[str] = mapped_column(ForeignKey("session_steps.id"), index=True)
    item_id: Mapped[str] = mapped_column(String(64))
    item_version: Mapped[int] = mapped_column(Integer)
    attempt_kind: Mapped[str] = mapped_column(String(24))
    answer_payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    answer_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    active_duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    effort: Mapped[str] = mapped_column(String(8), default="good")
    hinted: Mapped[bool] = mapped_column(Boolean, default=False)
    revealed_before_answer: Mapped[bool] = mapped_column(Boolean, default=False)
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    idempotency_key: Mapped[str] = mapped_column(String(36))
    request_hash: Mapped[str] = mapped_column(String(64))
    evaluation_status: Mapped[str] = mapped_column(String(24), default="pending")


class RetentionEvaluation(Base):
    __tablename__ = "retention_evaluations"
    __table_args__ = (
        UniqueConstraint("attempt_id", "revision", name="uq_retention_evaluation_revision"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    attempt_id: Mapped[str] = mapped_column(ForeignKey("retention_attempts.id"), index=True)
    revision: Mapped[int] = mapped_column(Integer)
    method: Mapped[str] = mapped_column(String(24))
    status: Mapped[str] = mapped_column(String(24))
    criteria_results: Mapped[list[dict]] = mapped_column(JSON, default=list)
    feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    checker_details: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    rubric_version: Mapped[int] = mapped_column(Integer)
    model_id: Mapped[str | None] = mapped_column(String(160), nullable=True)
    evaluated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class CycleFinalization(Base):
    __tablename__ = "cycle_finalizations"
    __table_args__ = (
        UniqueConstraint("state_id", "due_cycle", name="uq_cycle_finalization"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    state_id: Mapped[str] = mapped_column(ForeignKey("review_states.id"))
    due_cycle: Mapped[str] = mapped_column(String(36))
    first_attempt_id: Mapped[str] = mapped_column(ForeignKey("retention_attempts.id"))
    final_evaluation_id: Mapped[str] = mapped_column(ForeignKey("retention_evaluations.id"))
    previous_schedule_snapshot: Mapped[dict] = mapped_column(JSON)
    new_schedule_snapshot: Mapped[dict] = mapped_column(JSON)
    policy_version: Mapped[int] = mapped_column(Integer)
    elapsed_seconds: Mapped[int] = mapped_column(Integer)
    evidence_kind: Mapped[str] = mapped_column(String(24))
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class ReviewEvent(Base):
    __tablename__ = "review_events"
    __table_args__ = {"info": {"retention": True}}
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    state_id: Mapped[str] = mapped_column(ForeignKey("review_states.id"))
    attempt_id: Mapped[str | None] = mapped_column(
        ForeignKey("retention_attempts.id"), nullable=True
    )
    event_type: Mapped[str] = mapped_column(String(32))
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class RewardClaim(Base):
    __tablename__ = "reward_claims"
    __table_args__ = (
        UniqueConstraint("user_id", "objective_id", "due_cycle", name="uq_reward_claim_cycle"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    objective_id: Mapped[str] = mapped_column(ForeignKey("learning_objectives.id"))
    due_cycle: Mapped[str] = mapped_column(String(36))
    finalization_id: Mapped[str] = mapped_column(ForeignKey("cycle_finalizations.id"))
    amount: Mapped[int] = mapped_column(Integer)
    xp_transaction_id: Mapped[str | None] = mapped_column(
        ForeignKey("xp_transactions.id"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(24))


class NoteRecallDraft(Base):
    __tablename__ = "note_recall_drafts"
    __table_args__ = {"info": {"retention": True}}
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    owner_user_id: Mapped[str] = mapped_column(String(36), index=True)
    note_id: Mapped[str | None] = mapped_column(ForeignKey("notes.id"), nullable=True)
    source_revision: Mapped[str] = mapped_column(String(64))
    source_hash: Mapped[str] = mapped_column(String(64))
    source_excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    reference: Mapped[str | None] = mapped_column(Text, nullable=True)
    rubric: Mapped[list[dict]] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(24), default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class QuizRun(Base):
    __tablename__ = "quiz_runs"
    __table_args__ = (
        CheckConstraint("assigned_count >= 1 AND assigned_count <= 50", name="ck_quiz_run_count"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    session_id: Mapped[str | None] = mapped_column(ForeignKey("review_sessions.id"), nullable=True)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    mode: Mapped[str] = mapped_column(String(16))
    assignments: Mapped[list[dict]] = mapped_column(JSON)
    assigned_count: Mapped[int] = mapped_column(Integer)
    correct_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class LegacyImportMap(Base):
    __tablename__ = "legacy_import_map"
    __table_args__ = (
        UniqueConstraint("legacy_table", "legacy_id", "target_type", name="uq_legacy_import_map"),
        {"info": {"retention": True}},
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uuid_str)
    legacy_table: Mapped[str] = mapped_column(String(64))
    legacy_id: Mapped[str] = mapped_column(String(64))
    target_type: Mapped[str] = mapped_column(String(64))
    target_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    resolution: Mapped[str] = mapped_column(String(24))
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
