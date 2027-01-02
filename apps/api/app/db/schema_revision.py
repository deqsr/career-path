"""Require the deployed PostgreSQL schema to match the shipped Alembic head."""

from pathlib import Path

from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy.engine import Connection


def require_current_migration(connection: Connection) -> None:
    expected = set(ScriptDirectory(str(Path(__file__).with_name("migrations"))).get_heads())
    actual = set(MigrationContext.configure(connection).get_current_heads())
    if actual != expected:
        raise RuntimeError(
            "Database migration required: review DATABASE_URL and run alembic upgrade head "
            "against the intended PostgreSQL database before starting the API."
        )
