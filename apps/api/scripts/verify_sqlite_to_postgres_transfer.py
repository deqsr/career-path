"""Opt-in integration rehearsal using only synthetic data and a private temporary PG cluster."""
from __future__ import annotations

import argparse
import hashlib
import json
import secrets
import shutil
import sqlite3
import subprocess
import tempfile
from contextlib import closing
from pathlib import Path

import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from pgvector.sqlalchemy import Vector

from app.db.base import Base
from scripts.migrate_sqlite_to_postgres import MIGRATIONS, MigrationError, ident, transfer

RAW_JSON = '{ "precise": 1.12345678901234567890, "nested": [null, true, "текст"] }'
STEP_DATA = '{"theoryRead":{"0":true},"microTaskPassed":{"0":true},"userCode":{"0":"synthetic code"}}'
CODE = 'print("synthetic, no execution")\n'
TIMESTAMP = "2026-12-01 12:34:56.123456"
OFFSET_TIMESTAMP = "2026-12-01T14:34:56.123456+02:00"


def upgrade(url: str) -> None:
    config = Config(str(MIGRATIONS.parents[2] / "alembic.ini"))
    config.set_main_option("script_location", str(MIGRATIONS))
    config.attributes["database_url"] = url
    command.upgrade(config, "head")


def synthetic_source(path: Path) -> dict[str, str]:
    upgrade(f"sqlite+pysqlite:///{path}")
    tables = list(Base.metadata.sorted_tables)
    ids = {table.name: f"synthetic-{index}" for index, table in enumerate(tables)}
    ids["catalog_lesson_publications"] = ids["lessons"]
    references = {"user_id": "users", "owner_user_id": "users", "node_id": "roadmap_nodes",
                  "lesson_id": "lessons", "task_id": "learning_tasks"}
    with closing(sqlite3.connect(path)) as conn:
        conn.execute("PRAGMA foreign_keys=ON")
        for table in tables:
            values = {}
            for col in table.columns:
                kind = col.type
                if col.foreign_keys:
                    value = ids[next(iter(col.foreign_keys)).column.table.name]
                elif col.primary_key:
                    value = ids[table.name]
                elif col.name in references:
                    value = ids[references[col.name]]
                elif col.nullable:
                    value = None
                elif isinstance(kind, sa.Boolean):
                    value = 1
                elif isinstance(kind, sa.Integer):
                    value = 1
                elif isinstance(kind, sa.Float):
                    value = 2.2
                elif isinstance(kind, sa.DateTime):
                    value = TIMESTAMP
                elif isinstance(kind, sa.JSON):
                    value = RAW_JSON
                else:
                    value = "demo"
                values[col.name] = value
            if table.name == "users":
                values.update(email="synthetic@example.invalid", password_hash="not-a-real-password-hash", xp=42, level=2)
            elif table.name == "knowledge_chunks":
                assert isinstance(table.c.embedding.type, Vector)
                values["embedding"] = json.dumps([0.125, -0.5] + [0.0] * 382)
            elif table.name == "user_task_progress":
                values.update(status="completed", self_rating=4, completed_at=OFFSET_TIMESTAMP, submitted_code=CODE)
            elif table.name == "user_lesson_progress":
                values.update(is_completed=1, completed_at=TIMESTAMP, step_data=STEP_DATA)
            elif table.name == "review_cards":
                values.update(options=None, key_points="null")
            elif table.name == "xp_transactions":
                values.update(amount=42, source_id=ids["learning_tasks"])
            fields = ",".join(ident(name) for name in values)
            placeholders = ",".join("?" for _ in values)
            conn.execute(f"INSERT INTO {ident(table.name)} ({fields}) VALUES ({placeholders})", list(values.values()))
        conn.commit()
    return ids


def expected_failure(path: Path, url: str, *, apply: bool = True, legacy: bool = False,
                     reason: str = "") -> None:
    try:
        transfer(path, url, apply=apply, allow_legacy_no_retention=legacy)
    except MigrationError as exc:
        assert reason in str(exc), f"Unexpected refusal: {exc}"
        return
    raise AssertionError("Unsupported transfer unexpectedly succeeded")


def target_counts(url: str) -> dict[str, int]:
    engine = sa.create_engine(url, hide_parameters=True)
    try:
        with engine.connect() as conn:
            return {table.name: conn.scalar(sa.select(sa.func.count()).select_from(table))
                    for table in Base.metadata.sorted_tables}
    finally:
        engine.dispose()


def verify_values(url: str, ids: dict[str, str]) -> None:
    engine = sa.create_engine(url, hide_parameters=True)
    try:
        with engine.connect() as conn:
            user = conn.execute(sa.text("SELECT id,xp,password_hash FROM users")).one()
            assert user == (ids["users"], 42, "not-a-real-password-hash")
            row = conn.execute(sa.text("SELECT user_id,task_id,status,self_rating,submitted_code,completed_at AT TIME ZONE 'UTC' FROM user_task_progress")).one()
            assert row[:5] == (ids["users"], ids["learning_tasks"], "completed", 4, CODE)
            assert str(row[5]) == TIMESTAMP
            assert conn.execute(sa.text("SELECT step_data::text FROM user_lesson_progress")).scalar_one() == STEP_DATA
            assert conn.execute(sa.text("SELECT metadata_json::text FROM knowledge_chunks")).scalar_one() == RAW_JSON
            assert conn.execute(sa.text("SELECT vector_dims(embedding),embedding::text FROM knowledge_chunks")).one() == (384, "[0.125,-0.5," + ",".join("0" for _ in range(382)) + "]")
            assert conn.execute(sa.text("SELECT options IS NULL,key_points::text FROM review_cards")).one() == (True, "null")
            assert conn.execute(sa.text("SELECT user_id,amount FROM xp_transactions")).one() == (ids["users"], 42)
    finally:
        engine.dispose()


def run(postgres_bin: Path) -> None:
    with tempfile.TemporaryDirectory(prefix="cp-transfer-synthetic-", dir="/tmp") as directory:
        root = Path(directory)
        cluster = root / "cluster"
        socket = root / "socket"
        socket.mkdir(mode=0o700)
        port = 55000 + secrets.randbelow(1000)  # Unique Unix socket; no TCP listener.
        def pg(binary: str, *args: str) -> None:
            subprocess.run([str(postgres_bin / binary), *args], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        pg("initdb", "-D", str(cluster), "-A", "trust", "-U", "transfer_test", "--no-locale", "-E", "UTF8", "--no-sync")
        pg("pg_ctl", "-D", str(cluster), "-l", str(root / "pg.log"), "-o", f"-k {socket} -p {port} -h '' -F", "-w", "start")
        try:
            def database(name: str) -> str:
                pg("createdb", "-h", str(socket), "-p", str(port), "-U", "transfer_test", name)
                url = f"postgresql+psycopg://transfer_test@/{name}?host={socket}&port={port}"
                upgrade(url)
                return url
            source = root / "snapshot.sqlite"
            ids = synthetic_source(source)
            source_hash = hashlib.sha256(source.read_bytes()).digest()
            destination = database("transfer_ok")
            preflight = transfer(source, destination)
            assert len(preflight.counts) == len(Base.metadata.tables) and set(preflight.counts.values()) == {1}
            assert not preflight.omitted_legacy_tables and set(target_counts(destination).values()) == {0}
            receipt = transfer(source, destination, apply=True)
            assert receipt == preflight and target_counts(destination) == receipt.counts
            verify_values(destination, ids)
            # A repeated transfer must refuse to overwrite existing data.
            expected_failure(source, destination, reason="already contains app data")
            assert target_counts(destination) == receipt.counts
            assert hashlib.sha256(source.read_bytes()).digest() == source_hash
            # A late bad field after earlier batches must roll back all target rows.
            bad = root / "bad.sqlite"
            shutil.copy2(source, bad)
            with closing(sqlite3.connect(bad)) as conn:
                conn.execute("UPDATE reward_claims SET amount='not-an-integer'")
                conn.commit()
            rollback_target = database("transfer_rollback")
            expected_failure(bad, rollback_target, reason="reward_claims.amount")
            assert set(target_counts(rollback_target).values()) == {0}
            # Exact documented legacy subset only, explicitly enabled; known absent
            # retention tables are not silently repaired or seeded.
            legacy = root / "legacy.sqlite"
            shutil.copy2(source, legacy)
            retention = {table.name for table in Base.metadata.sorted_tables if table.info.get("retention")}
            with closing(sqlite3.connect(legacy)) as conn:
                for table in reversed(Base.metadata.sorted_tables):
                    if table.name in retention:
                        conn.execute(f"DROP TABLE {ident(table.name)}")
                conn.execute("DROP TABLE alembic_version")
                conn.commit()
            legacy_target = database("transfer_legacy")
            expected_failure(legacy, legacy_target, apply=False)
            plan = transfer(legacy, legacy_target, allow_legacy_no_retention=True)
            assert set(plan.omitted_legacy_tables) == retention
            result = transfer(legacy, legacy_target, apply=True, allow_legacy_no_retention=True)
            assert result == plan and all(result.counts[name] == (0 if name in retention else 1) for name in result.counts)
            partial = root / "partial.sqlite"
            shutil.copy2(source, partial)
            with closing(sqlite3.connect(partial)) as conn:
                conn.execute("DROP TABLE reward_claims")
                conn.commit()
            expected_failure(partial, rollback_target, apply=False, legacy=True)
            assert set(target_counts(rollback_target).values()) == {0}
            print(f"PASS: {len(receipt.counts)} tables / {sum(receipt.counts.values())} synthetic rows; IDs, FK order, UTC, precise raw JSON/null, vector(384), account/task/lesson/XP verified; source unchanged; existing target refused; late rollback; explicit legacy/partial checks.")
        finally:
            pg("pg_ctl", "-D", str(cluster), "-m", "immediate", "-w", "stop")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--postgres-bin", type=Path, required=True, help="Local PostgreSQL binaries with pgvector installed")
    run(parser.parse_args().postgres_bin)
