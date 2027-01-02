"""Migration rehearsals run only against fresh, disposable SQLite files."""

import sys
import uuid
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text

import app.db.models  # noqa: F401 - register all model tables for schema coverage
from app.db.base import Base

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
        assert set(Base.metadata.tables) <= tables
        for table_name, table in Base.metadata.tables.items():
            actual_columns = {column["name"] for column in inspect(connection).get_columns(table_name)}
            assert set(table.columns.keys()) <= actual_columns, table_name
        assert {"xp", "level"} <= {column["name"] for column in inspect(connection).get_columns("users")}
        assert {"lesson_id", "task_id", "tags", "is_pinned"} <= {
            column["name"] for column in inspect(connection).get_columns("notes")}
        assert connection.exec_driver_sql("select version_num from alembic_version").scalar() == "0005_review_card_indexes"
        indexes = {index["name"] for index in inspect(connection).get_indexes("review_cards")}
        assert {"ix_review_cards_card_kind", "ix_review_cards_due_at", "ix_review_cards_node_id"} <= indexes
    command.upgrade(config, "head")


def test_upgrade_from_0003_preserves_preexisting_legacy_logs(tmp_path: Path) -> None:
    database = tmp_path / "legacy-schema.db"
    config = _config(database)
    command.upgrade(config, "0003_retention_workflow")
    engine = create_engine(f"sqlite:///{database.as_posix()}")
    with engine.begin() as connection:
        connection.exec_driver_sql(
            "CREATE TABLE review_logs (id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, "
            "card_id VARCHAR(36) NOT NULL, rating INTEGER NOT NULL, old_interval_days INTEGER NOT NULL, "
            "new_interval_days INTEGER NOT NULL, review_duration_seconds INTEGER NOT NULL, created_at TIMESTAMP)"
        )
        connection.execute(text("INSERT INTO review_logs VALUES "
                                "('log-1','owner','card-1',4,1,3,20,'2026-01-01 12:00:00')"))
    command.upgrade(config, "head")
    with engine.connect() as connection:
        assert connection.execute(text("SELECT rating, old_interval_days, new_interval_days "
                                       "FROM review_logs WHERE id='log-1'")).one() == (4, 1, 3)
        indexes = {index["name"] for index in inspect(connection).get_indexes("review_logs")}
        assert {"ix_review_logs_user_id", "ix_review_logs_card_id"} <= indexes
    engine.dispose()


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


def test_legacy_import_preserves_all_history_and_quarantines_orphan_logs(tmp_path: Path) -> None:
    database = tmp_path / "complete-history.db"
    command.upgrade(_config(database), "head")
    engine = create_engine(f"sqlite:///{database.as_posix()}")
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO users (id,email,password_hash) "
                                "VALUES ('owner','owner@example.com','hash')"))
        connection.execute(text("INSERT INTO users (id,email,password_hash) "
                                "VALUES ('other','other@example.com','hash')"))
        connection.execute(text("INSERT INTO roadmap_nodes "
                                "(id,title,summary,sequence,estimated_hours,prerequisites,market_relevance) "
                                "VALUES ('node-1','Node','Summary',1,1,'[]','Relevant')"))
        connection.execute(text("INSERT INTO lessons "
                                "(id,node_id,title,outcome,content_markdown,sequence) "
                                "VALUES ('lesson-1','node-1','Lesson','Outcome','Content',1)"))
        connection.execute(text("INSERT INTO learning_tasks "
                                "(id,node_id,title,brief,task_kind,estimated_minutes,acceptance_criteria,sequence) "
                                "VALUES ('task-1','node-1','Task','Brief','code',5,'[]',1)"))
        connection.execute(text("INSERT INTO user_lesson_progress "
                                "(id,user_id,lesson_id,is_completed) VALUES ('lesson-progress-1','owner','lesson-1',1)"))
        connection.execute(text("INSERT INTO user_task_progress "
                                "(id,user_id,task_id,status,self_rating) "
                                "VALUES ('task-progress-1','owner','task-1','completed',5)"))
        connection.execute(text("INSERT INTO quiz_attempts "
                                "(id,user_id,node_id,score,answers) "
                                "VALUES ('quiz-1','owner','node-1',1.0,'{}')"))
        connection.execute(text("INSERT INTO review_cards "
                                "(id,user_id,source_id,ease_factor,interval_days,repetitions) "
                                "VALUES ('card-1','owner','lesson-1',2.5,3,2)"))
        connection.execute(text("INSERT INTO review_logs "
                                "(id,user_id,card_id,rating) VALUES ('log-1','owner','card-1',4)"))
        connection.execute(text("INSERT INTO review_logs "
                                "(id,user_id,card_id,rating) VALUES ('log-orphan','owner','missing-card',5)"))
        connection.execute(text("INSERT INTO review_logs "
                                "(id,user_id,card_id,rating) VALUES ('log-other','other','card-1',5)"))
        connection.execute(text("INSERT INTO notes (id,user_id,title,content_markdown) "
                                "VALUES ('note-1','owner','Title','Original note')"))
        connection.execute(text("INSERT INTO xp_transactions "
                                "(id,user_id,amount,reason,source_type) "
                                "VALUES ('xp-1','owner',25,'lesson','lesson')"))
    before = {}
    with engine.connect() as connection:
        for table in ("user_lesson_progress", "user_task_progress", "quiz_attempts", "review_cards",
                      "review_logs", "notes", "xp_transactions"):
            before[table] = connection.execute(text(f'SELECT * FROM "{table}" ORDER BY id')).all()
    first = _inspect_legacy(str(database), apply=True)
    second = _inspect_legacy(str(database), apply=True)
    assert first["mapped"] == 7
    assert first["quarantined"] == 2
    assert second["mapped"] == second["quarantined"] == 0
    assert second["existing"] == 9
    with engine.connect() as connection:
        for table, expected in before.items():
            assert connection.execute(text(f'SELECT * FROM "{table}" ORDER BY id')).all() == expected
        assert connection.execute(text("SELECT resolution FROM legacy_import_map "
                                       "WHERE legacy_table='review_logs' AND legacy_id='log-orphan'")) \
            .scalar_one() == "quarantined"
        assert connection.execute(text("SELECT reason FROM legacy_import_map "
                                       "WHERE legacy_table='review_logs' AND legacy_id='log-other'")) \
            .scalar_one() == "review card belongs to another user"
        assert connection.execute(text("SELECT count(*) FROM legacy_import_map")).scalar_one() == 9
        expected_id = str(uuid.uuid5(uuid.NAMESPACE_URL, "career-path:notes:note-1:legacy_history"))
        assert connection.execute(text("SELECT id FROM legacy_import_map "
                                       "WHERE legacy_table='notes' AND legacy_id='note-1'")) \
            .scalar_one() == expected_id
        assert connection.execute(text("SELECT count(*) FROM review_states")).scalar_one() == 0
        assert connection.execute(text("SELECT count(*) FROM retention_attempts")).scalar_one() == 0
    engine.dispose()


def test_importer_rejects_working_database_path() -> None:
    with pytest.raises(ValueError, match="working career.db"):
        _inspect_legacy(str(Path(__file__).parents[1] / "career.db"))


def test_explicit_migration_url_and_schema_revision_gate(tmp_path: Path) -> None:
    from sqlalchemy.engine import URL

    from app.db.schema_revision import require_current_migration

    # ConfigParser must never interpret percent escapes in a caller-provided URL.
    database = tmp_path / "migration%review.db"
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parents[1] / "app/db/migrations"))
    config.attributes["database_url"] = URL.create("sqlite+pysqlite", database=str(database))
    engine = create_engine(config.attributes["database_url"])
    with engine.connect() as connection:
        with pytest.raises(RuntimeError, match="Database migration required"):
            require_current_migration(connection)
        assert inspect(connection).get_table_names() == []
    command.upgrade(config, "0004_legacy_schema_gap")
    with engine.begin() as connection:
        with pytest.raises(RuntimeError, match="Database migration required"):
            require_current_migration(connection)
        # Simulate an old create_all deployment where one index already exists.
        connection.exec_driver_sql("CREATE INDEX ix_review_cards_due_at ON review_cards (due_at)")
    command.upgrade(config, "head")
    with engine.connect() as connection:
        require_current_migration(connection)
        assert {index["name"] for index in inspect(connection).get_indexes("review_cards")} >= {
            "ix_review_cards_card_kind", "ix_review_cards_due_at", "ix_review_cards_node_id"}
    engine.dispose()
