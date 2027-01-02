"""Restore indexes already declared on legacy review cards.

Revision ID: 0005_review_card_indexes
Revises: 0004_legacy_schema_gap
"""

import sqlalchemy as sa
from alembic import op

revision = "0005_review_card_indexes"
down_revision = "0004_legacy_schema_gap"
branch_labels = None
depends_on = None

_INDEXES = {
    "ix_review_cards_card_kind": "card_kind",
    "ix_review_cards_due_at": "due_at",
    "ix_review_cards_node_id": "node_id",
}


def upgrade() -> None:
    existing = {index["name"] for index in sa.inspect(op.get_bind()).get_indexes("review_cards")}
    for index, column in _INDEXES.items():
        if index not in existing:
            op.create_index(index, "review_cards", [column])


def downgrade() -> None:
    # These indexes may predate Alembic on an older create_all database.
    # Leave them intact rather than removing pre-existing user schema indexes.
    pass
