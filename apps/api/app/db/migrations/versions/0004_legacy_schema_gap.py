"""Restore legacy tables omitted by the original Alembic baseline.

Revision ID: 0004_legacy_schema_gap
Revises: 0003_retention_workflow

These tables may already exist in databases previously initialized by
create_all/ensure_schema. Preserve their rows and create only missing tables
and indexes.
"""

import sqlalchemy as sa
from alembic import op

revision = "0004_legacy_schema_gap"
down_revision = "0003_retention_workflow"
branch_labels = None
depends_on = None


def _create_missing(table_name: str, *columns: sa.Column, indexes: tuple[tuple[str, str], ...] = ()) -> None:
    bind = op.get_bind()
    if not sa.inspect(bind).has_table(table_name):
        op.create_table(table_name, *columns)
    existing_indexes = {index["name"] for index in sa.inspect(bind).get_indexes(table_name)}
    for name, column in indexes:
        if name not in existing_indexes:
            op.create_index(name, table_name, [column])


def upgrade() -> None:
    _create_missing(
        "review_logs",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), nullable=False),
        sa.Column("card_id", sa.String(36), sa.ForeignKey("review_cards.id"), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("old_interval_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("new_interval_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("review_duration_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        indexes=(("ix_review_logs_user_id", "user_id"), ("ix_review_logs_card_id", "card_id")),
    )
    _create_missing(
        "reinforcement_tasks",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("node_id", sa.String(64), sa.ForeignKey("roadmap_nodes.id"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("task_kind", sa.String(32), nullable=False, server_default="code"),
        sa.Column("starter_code", sa.Text()),
        sa.Column("solution_criteria", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("bonus_xp", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("cooldown_days", sa.Integer(), nullable=False, server_default="7"),
        indexes=(("ix_reinforcement_tasks_node_id", "node_id"),),
    )
    _create_missing(
        "user_reinforcement_progress",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), nullable=False),
        sa.Column("reinforcement_task_id", sa.String(64), sa.ForeignKey("reinforcement_tasks.id"), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("xp_awarded", sa.Integer(), nullable=False, server_default="30"),
        sa.UniqueConstraint("user_id", "reinforcement_task_id", name="uq_user_reinforcement"),
        indexes=(
            ("ix_user_reinforcement_progress_user_id", "user_id"),
            ("ix_user_reinforcement_progress_reinforcement_task_id", "reinforcement_task_id"),
        ),
    )
    _create_missing(
        "student_evaluations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), nullable=False),
        sa.Column("evaluator_type", sa.String(32), nullable=False, server_default="human_mentor"),
        sa.Column("evaluator_name", sa.String(128), nullable=False, server_default="Tech Lead & AI Mentor"),
        sa.Column("version_title", sa.String(200), nullable=False),
        sa.Column("overall_score", sa.Float(), nullable=False),
        sa.Column("current_level_label", sa.String(64), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("radar_competencies", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("strengths", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("bottlenecks", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("theory_mastery", sa.JSON(), nullable=False, server_default="{}"),
        sa.Column("action_plan", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("full_report_markdown", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        indexes=(("ix_student_evaluations_user_id", "user_id"),),
    )


def downgrade() -> None:
    # Some installations had these tables (with user data) before Alembic.
    # A schema downgrade must never discard their history.
    pass
