"""Migration rehearsals run only against fresh, disposable SQLite files."""

import sys
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text

sys.path.insert(0, str(Path(__file__).parents[3] / "scripts"))


def _inspect_legacy(database: str, apply: bool = False) -> dict:
    from migrate_retention import inspect_legacy

    return inspect_legacy(database, apply=apply)


def _config(database: Path) -> Config:
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parents[1] / "app/db/migrations"))
    config.set_main_option("sqlalchemy.url", f"sqlite:///{database.as_posix()}")
    config.attributes["database_url"] = f"sqlite:///{database.as_posix()}"
    return config


def test_clean_upgrade_and_repeat(tmp_path: Path) -> None:
    database = tmp_path / "migration-test.db"
    config = _config(database)
    command.upgrade(config, "head")
    with create_engine(f"sqlite:///{database.as_posix()}").connect() as connection:
        tables = set(inspect(connection).get_table_names())
        assert {"users", "lessons", "lesson_steps", "user_lesson_progress", "xp_transactions",
                "alembic_version", "review_states", "retention_attempts"} <= tables
        assert {"xp", "level"} <= {column["name"] for column in inspect(connection).get_columns("users")}
        assert {"lesson_id", "task_id", "tags", "is_pinned"} <= {
            column["name"] for column in inspect(connection).get_columns("notes")}
        assert connection.exec_driver_sql("select version_num from alembic_version").scalar() == "0003_retention_workflow"
    command.upgrade(config, "head")


def test_legacy_import_is_repeatable_and_keeps_source_rows(tmp_path: Path) -> None:
    database = tmp_path / "legacy-copy.db"
    command.upgrade(_config(database), "head")
    engine = create_engine(f"sqlite:///{database.as_posix()}")
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO notes (id,user_id,title,content_markdown) "
                                "VALUES ('note-1','owner','Original','Keep this text')"))
    dry = _inspect_legacy(str(database))
    assert dry["sources"]["notes"]["rows"] == 1
    assert dry["mapped"] == 1
    first = _inspect_legacy(str(database), apply=True)
    second = _inspect_legacy(str(database), apply=True)
    assert first["mapped"] == 1
    assert second["mapped"] == 0
    assert second["existing"] == 1
    with engine.connect() as connection:
        assert connection.execute(text("SELECT content_markdown FROM notes WHERE id='note-1'")).scalar() == "Keep this text"
        assert connection.execute(text("SELECT count(*) FROM legacy_import_map")).scalar() == 1
    engine.dispose()


def test_importer_rejects_working_database_path() -> None:
    with pytest.raises(ValueError, match="working career.db"):
        _inspect_legacy(str(Path(__file__).parents[1] / "career.db"))
