from pathlib import Path

from alembic import command
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError
from test_retention_migration import _config


def test_retention_constraints_and_indexes(tmp_path: Path) -> None:
    database = tmp_path / "models.db"
    command.upgrade(_config(database), "head")
    engine = create_engine(f"sqlite:///{database.as_posix()}")
    with engine.begin() as connection:
        indexes = {index["name"] for index in inspect(connection).get_indexes("review_states")}
        assert "ix_review_states_user_due" in indexes
        try:
            connection.execute(text("INSERT INTO review_sessions "
                "(id,user_id,mode,budget_seconds,timezone,status,version) "
                "VALUES ('bad','u','daily',600,'UTC','active',0)"))
        except IntegrityError:
            pass
        else:
            raise AssertionError("session version check must reject zero")


def test_new_tables_are_excluded_from_legacy_startup() -> None:
    import app.db.models  # noqa: F401
    from app.db.base import Base

    legacy_tables = [table.name for table in Base.metadata.sorted_tables if not table.info.get("retention")]
    assert "review_states" not in legacy_tables
    assert "users" in legacy_tables
