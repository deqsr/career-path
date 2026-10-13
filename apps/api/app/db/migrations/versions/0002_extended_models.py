"""add extended learning models

Revision ID: 0002
Revises: 0001
Create Date: 2026-09-22
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001_initial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- lesson_steps ---
    op.create_table(
        "lesson_steps",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("lesson_id", sa.String(64), sa.ForeignKey("lessons.id"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("content_markdown", sa.Text(), nullable=False),
        sa.Column("code_example", sa.Text(), nullable=True),
        sa.Column("step_order", sa.Integer(), nullable=False),
    )
    op.create_index("ix_lesson_steps_lesson_id", "lesson_steps", ["lesson_id"])

    # --- task_hints ---
    op.create_table(
        "task_hints",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("task_id", sa.String(64), sa.ForeignKey("learning_tasks.id"), nullable=False),
        sa.Column("hint_level", sa.Integer(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
    )
    op.create_index("ix_task_hints_task_id", "task_hints", ["task_id"])

    # --- user_hint_usage ---
    op.create_table(
        "user_hint_usage",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), nullable=False),
        sa.Column("hint_id", sa.String(64), sa.ForeignKey("task_hints.id"), nullable=False),
        sa.Column(
            "revealed_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("user_id", "hint_id", name="uq_user_hint"),
    )
    op.create_index("ix_user_hint_usage_user_id", "user_hint_usage", ["user_id"])
    op.create_index("ix_user_hint_usage_hint_id", "user_hint_usage", ["hint_id"])

    # --- interview_questions ---
    op.create_table(
        "interview_questions",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("category", sa.String(64), nullable=False),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("model_answer", sa.Text(), nullable=False),
        sa.Column("difficulty", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("node_id", sa.String(64), nullable=True),
    )

    # --- user_activities ---
    op.create_table(
        "user_activities",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), nullable=False),
        sa.Column("activity_type", sa.String(32), nullable=False),
        sa.Column("reference_id", sa.String(64), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index("ix_user_activities_user_id", "user_activities", ["user_id"])

    # --- mentor_conversations ---
    op.create_table(
        "mentor_conversations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), nullable=False),
        sa.Column("node_id", sa.String(64), nullable=True),
        sa.Column("task_id", sa.String(64), nullable=True),
        sa.Column("messages", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index("ix_mentor_conversations_user_id", "mentor_conversations", ["user_id"])


def downgrade() -> None:
    op.drop_table("mentor_conversations")
    op.drop_table("user_activities")
    op.drop_table("interview_questions")
    op.drop_table("user_hint_usage")
    op.drop_table("task_hints")
    op.drop_table("lesson_steps")
