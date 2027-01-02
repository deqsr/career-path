"""Explicit, read-only SQLite snapshot to empty PostgreSQL data transfer."""
from __future__ import annotations

import argparse
import json
import math
import os
import sqlite3
import struct
from contextlib import closing
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import sqlalchemy as sa
from alembic.script import ScriptDirectory
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.engine import make_url

from app.db import models  # noqa: F401 - registers the canonical metadata
from app.db.base import Base

BATCH_SIZE = 250
TARGET_ENV = "CAREER_PATH_MIGRATION_TARGET_URL"
MIGRATIONS = Path(__file__).resolve().parents[1] / "app" / "db" / "migrations"


class MigrationError(RuntimeError):
    """Operator-facing errors contain schema names, never row values or a DSN."""


@dataclass(frozen=True)
class TransferReceipt:
    counts: dict[str, int]
    omitted_legacy_tables: tuple[str, ...]


def ident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def snapshot_identity(path: Path) -> tuple[int, int, int, int]:
    if any(Path(str(path) + suffix).exists() for suffix in ("-wal", "-shm", "-journal")):
        raise MigrationError("SQLite snapshot has journal sidecars; create a standalone backup first")
    info = path.stat()
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns


def read_source_schema(source: sqlite3.Connection, tables: list[sa.Table], *,
                       allow_legacy_no_retention: bool, revisions: ScriptDirectory) -> set[str]:
    present = {row[0] for row in source.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
    )}
    source_revision = None
    if "alembic_version" in present:
        rows = source.execute("SELECT version_num FROM alembic_version").fetchall()
        try:
            version = revisions.get_revision(rows[0][0]) if len(rows) == 1 else None
            valid_revision = version is not None and version.revision == rows[0][0]
        except Exception:
            valid_revision = False
        if not valid_revision:
            raise MigrationError("SQLite snapshot has an unsupported Alembic revision")
        source_revision = rows[0][0]
        present.remove("alembic_version")
    expected = {table.name for table in tables}
    legacy = {table.name for table in tables if not table.info.get("retention")}
    if present != expected:
        if not (allow_legacy_no_retention and present == legacy and
                source_revision in {None, "0001_initial", "0002"}):
            missing = sorted(expected - present)
            # Unknown names may originate in an unrelated private database.
            raise MigrationError(f"SQLite schema is unsupported; missing app tables: {', '.join(missing) or 'none'}; unexpected tables: {len(present - expected)}")
    for table in tables:
        if table.name not in present:
            continue
        columns = source.execute(f"PRAGMA table_xinfo({ident(table.name)})").fetchall()
        if {row[1] for row in columns} != set(table.columns.keys()) or any(row[6] for row in columns):
            raise MigrationError(f"SQLite schema columns differ for {table.name}")
    if source.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise MigrationError("SQLite integrity check failed")
    if source.execute("PRAGMA foreign_key_check").fetchone() is not None:
        raise MigrationError("SQLite foreign-key integrity check failed")
    return present


def target_url(raw: str) -> sa.URL:
    try:
        url = make_url(raw)
        if (url.drivername not in {"postgresql", "postgresql+psycopg", "postgresql+asyncpg"}
                or not url.database or not url.username or not (url.host or url.query.get("host"))
                or "service" in url.query or "options" in url.query or "dbname" in url.query):
            raise ValueError
        return url.set(drivername="postgresql+psycopg")
    except Exception:
        raise MigrationError(f"Provide an explicit PostgreSQL database, host and user via {TARGET_ENV}") from None


def compatible_type(expected: sa.types.TypeEngine, actual: sa.types.TypeEngine) -> bool:
    if isinstance(expected, Vector):
        return isinstance(actual, Vector) and actual.dim == expected.dim
    if isinstance(expected, sa.JSON):
        return isinstance(actual, sa.JSON) and not isinstance(actual, JSONB)
    if isinstance(expected, sa.DateTime):
        return isinstance(actual, sa.DateTime) and actual.timezone == expected.timezone
    if isinstance(expected, sa.Boolean):
        return isinstance(actual, sa.Boolean)
    if isinstance(expected, sa.Integer):
        return isinstance(actual, sa.Integer) and str(actual).upper() == "INTEGER"
    if isinstance(expected, sa.Float):
        return isinstance(actual, sa.Float) and str(actual).upper() != "REAL"
    if isinstance(expected, sa.Text):
        return isinstance(actual, sa.Text)
    if isinstance(expected, sa.String):
        return isinstance(actual, sa.String) and actual.length == expected.length
    return False


def preflight_target(conn: sa.Connection, tables: list[sa.Table], head: str) -> None:
    conn.execute(sa.text("SET LOCAL search_path TO pg_catalog, public"))
    conn.execute(sa.text("SET LOCAL TIME ZONE 'UTC'"))
    names = set(conn.execute(sa.text("""
        SELECT n.nspname, c.relname FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON c.relnamespace = n.oid
        WHERE c.relkind IN ('r', 'p', 'f', 'm', 'v')
          AND n.nspname NOT IN ('pg_catalog', 'information_schema')
          AND n.nspname NOT LIKE 'pg_toast%'
          AND n.nspname NOT LIKE 'pg_temp_%'
    """)).tuples().all())
    expected = {("public", table.name) for table in tables} | {("public", "alembic_version")}
    if names != expected:
        raise MigrationError("PostgreSQL destination is not the dedicated migrated app schema")
    # Block concurrent writes / migrations; no waiting for a busy live target.
    lock_tables = ", ".join(f'public.{ident(name)}' for _, name in sorted(expected))
    conn.execute(sa.text(f"LOCK TABLE {lock_tables} IN ACCESS EXCLUSIVE MODE NOWAIT"))
    revisions = conn.execute(sa.text("SELECT version_num FROM public.alembic_version")).scalars().all()
    if revisions != [head]:
        raise MigrationError("PostgreSQL destination is not at the current Alembic head")
    if conn.execute(sa.text("""
        SELECT 1 FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_class c ON t.tgrelid = c.oid
        JOIN pg_catalog.pg_namespace n ON c.relnamespace = n.oid
        WHERE n.nspname = 'public' AND NOT t.tgisinternal LIMIT 1
    """)).first() is not None:
        raise MigrationError("PostgreSQL destination has unsupported user triggers")
    inspector = sa.inspect(conn)
    for table in tables:
        cols = {col["name"]: col for col in inspector.get_columns(table.name, schema="public")}
        pk = list(inspector.get_pk_constraint(table.name, schema="public").get("constrained_columns", []))
        if set(cols) != set(table.columns.keys()) or pk != list(table.primary_key.columns.keys()):
            raise MigrationError(f"PostgreSQL schema columns or primary key differ for {table.name}")
        expected_fks = {(tuple(fk.column_keys), fk.referred_table.name,
                         tuple(element.column.name for element in fk.elements))
                        for fk in table.foreign_key_constraints}
        fk_rows = inspector.get_foreign_keys(table.name, schema="public")
        if any(fk["referred_schema"] not in {None, "public"} for fk in fk_rows):
            raise MigrationError(f"PostgreSQL foreign keys leave the app schema for {table.name}")
        actual_fks = {(tuple(fk["constrained_columns"]), fk["referred_table"], tuple(fk["referred_columns"]))
                      for fk in fk_rows}
        if expected_fks != actual_fks:
            raise MigrationError(f"PostgreSQL foreign keys differ for {table.name}")
        for col in table.columns:
            if not compatible_type(col.type, cols[col.name]["type"]):
                raise MigrationError(f"PostgreSQL type differs for {table.name}.{col.name}")
        if conn.execute(sa.text(f'SELECT 1 FROM public.{ident(table.name)} LIMIT 1')).first() is not None:
            raise MigrationError(f"PostgreSQL destination already contains app data ({table.name})")


def _reject_constant(_name: str) -> None:
    raise ValueError


def normalize(column: sa.Column, value: object) -> object:
    """Strict conversions from SQLite's raw storage values to PG bind values."""
    kind = column.type
    try:
        if value is None:
            if not column.nullable:
                raise ValueError
            return None
        if isinstance(kind, sa.JSON):
            if not isinstance(value, str):
                raise ValueError
            # Validate only; raw JSON text is bound as TEXT and cast to JSON.
            # Preserve decimal precision, formatting, and SQL NULL vs JSON null.
            json.loads(value, parse_constant=_reject_constant)
            return value
        if isinstance(kind, Vector):
            if not isinstance(value, str):
                raise ValueError
            values = json.loads(value, parse_constant=_reject_constant)
            if not isinstance(values, list) or len(values) != kind.dim:
                raise ValueError
            result = []
            for number in values:
                if type(number) not in (int, float) or not math.isfinite(number):
                    raise ValueError
                # pgvector stores finite float32 values, not float64.
                item = struct.unpack("!f", struct.pack("!f", number))[0]
                if not math.isfinite(item):
                    raise ValueError
                result.append(item)
            return result
        if isinstance(kind, sa.DateTime):
            if not isinstance(value, str) or ("T" not in value and " " not in value):
                raise ValueError
            parsed = datetime.fromisoformat(value)
            # The application stores UTC timestamps; SQLite loses the tz offset.
            return parsed.replace(tzinfo=UTC) if parsed.tzinfo is None else parsed.astimezone(UTC)
        if isinstance(kind, sa.Boolean):
            if type(value) is not int or value not in (0, 1):
                raise ValueError
            return bool(value)
        if isinstance(kind, sa.Integer):
            if type(value) is not int or not -(2**31) <= value < 2**31:
                raise ValueError
            return value
        if isinstance(kind, sa.Float):
            if type(value) not in (int, float) or not math.isfinite(value):
                raise ValueError
            return float(value)
        if isinstance(kind, sa.String):
            if not isinstance(value, str) or "\x00" in value or (kind.length is not None and len(value) > kind.length):
                raise ValueError
            return value
    except (ValueError, TypeError, OverflowError, struct.error, RecursionError):
        raise MigrationError(f"Unsupported source value for {column.table.name}.{column.name}") from None
    raise MigrationError(f"Unsupported ORM column type for {column.table.name}.{column.name}")


def copy_table(source: sqlite3.Connection, conn: sa.Connection, table: sa.Table, *, apply: bool) -> int:
    keys = list(table.primary_key.columns)
    if len(keys) != 1 or not isinstance(keys[0].type, sa.String):
        raise MigrationError(f"Unsupported primary key shape for {table.name}")
    key = keys[0]
    fields = ", ".join(ident(col.name) for col in table.columns)
    rows = source.execute(f'SELECT {fields} FROM {ident(table.name)}')
    binds = {}
    projections = []
    for col in table.columns:
        if isinstance(col.type, sa.JSON):
            binds[col.name] = sa.cast(sa.bindparam("v_" + col.name, type_=sa.Text()), col.type)
            projections.append(sa.cast(col, sa.Text()).label(col.name))
        else:
            binds[col.name] = sa.bindparam("v_" + col.name, type_=col.type)
            projections.append(col)
    statement = table.insert().values(**binds)
    count = 0
    while batch := rows.fetchmany(BATCH_SIZE):
        normalized = [{col.name: normalize(col, value) for col, value in zip(table.columns, row, strict=True)} for row in batch]
        if apply:
            conn.execute(statement, [{"v_" + name: val for name, val in row.items()} for row in normalized])
            expected = {row[key.name]: row for row in normalized}
            found = conn.execute(sa.select(*projections).where(key.in_(list(expected)))).mappings().all()
            if len(found) != len(normalized) or len(expected) != len(normalized):
                raise MigrationError(f"PostgreSQL row count differs in a batch of {table.name}")
            for returned in found:
                wanted = expected.get(returned[key.name])
                if wanted is None:
                    raise MigrationError(f"PostgreSQL primary keys differ in {table.name}")
                for col in table.columns:
                    actual = returned[col.name]
                    if isinstance(col.type, Vector) and actual is not None:
                        actual = list(actual)
                    if actual != wanted[col.name]:
                        raise MigrationError(f"PostgreSQL readback differs for {table.name}.{col.name}")
        count += len(normalized)
    return count


def transfer(snapshot: Path, destination: str, *, apply: bool = False,
             allow_legacy_no_retention: bool = False) -> TransferReceipt:
    """Check or transfer all rows in one transaction; never mutate the source."""
    engine = None
    stage = "source preflight"
    try:
        if snapshot.is_symlink() or not snapshot.is_file():
            raise MigrationError("Source must be a regular, standalone SQLite snapshot file")
        snapshot = snapshot.resolve(strict=True)
        original_identity = snapshot_identity(snapshot)
        revisions = ScriptDirectory(str(MIGRATIONS))
        head = revisions.get_current_head()
        if not head:
            raise MigrationError("Current Alembic head unavailable")
        tables = list(Base.metadata.sorted_tables)
        with closing(sqlite3.connect(snapshot.as_uri() + "?mode=ro&immutable=1", uri=True)) as source:
            source.execute("PRAGMA query_only=ON")
            source.execute("PRAGMA trusted_schema=OFF")
            present = read_source_schema(source, tables, allow_legacy_no_retention=allow_legacy_no_retention, revisions=revisions)
            stage = "target preflight"
            engine = sa.create_engine(target_url(destination), hide_parameters=True, echo=False)
            with engine.connect() as conn:
                transaction = conn.begin()
                try:
                    preflight_target(conn, tables, head)
                    counts = {}
                    for table in tables:
                        stage = f"{'copy' if apply else 'check'} {table.name}"
                        expected = source.execute(f'SELECT COUNT(*) FROM {ident(table.name)}').fetchone()[0] if table.name in present else 0
                        count = copy_table(source, conn, table, apply=apply) if table.name in present else 0
                        if count != expected:
                            raise MigrationError(f"SQLite row count changed for {table.name}")
                        counts[table.name] = count
                        if apply and conn.scalar(sa.select(sa.func.count()).select_from(table)) != count:
                            raise MigrationError(f"PostgreSQL total row count differs for {table.name}")
                    if apply:
                        stage = "final count verification"
                        for table in tables:
                            if conn.scalar(sa.select(sa.func.count()).select_from(table)) != counts[table.name]:
                                raise MigrationError(f"Final PostgreSQL row count differs for {table.name}")
                    stage = "source snapshot recheck"
                    if snapshot_identity(snapshot) != original_identity:
                        raise MigrationError("SQLite snapshot changed during transfer")
                    if apply:
                        stage = "commit"
                        transaction.commit()
                    else:
                        transaction.rollback()
                    return TransferReceipt(counts, tuple(sorted(set(counts) - present)))
                finally:
                    if transaction.is_active:
                        transaction.rollback()
    except MigrationError:
        raise
    except Exception as exc:
        if stage == "commit":
            raise MigrationError("Commit acknowledgement failed; outcome unconfirmed. Do not retry until the destination is independently inspected") from None
        raise MigrationError(f"Migration {stage} failed ({type(exc).__name__}); no commit requested") from None
    finally:
        if engine is not None:
            try:
                engine.dispose()
            except Exception:
                pass  # A disposal failure cannot change the transaction receipt.


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", required=True, type=Path, help="Standalone offline SQLite backup (not the live DB)")
    parser.add_argument("--apply", action="store_true", help="Commit a checked transfer; default validates only")
    parser.add_argument("--allow-legacy-no-retention", action="store_true", help="Explicitly allow the exact legacy table set with all retention tables absent")
    args = parser.parse_args()
    try:
        raw = os.environ.get(TARGET_ENV, "")
        if not raw:
            raise MigrationError(f"Set {TARGET_ENV}; do not put credentials on the command line")
        receipt = transfer(args.snapshot, raw, apply=args.apply, allow_legacy_no_retention=args.allow_legacy_no_retention)
    except MigrationError as exc:
        print(f"Transfer refused: {exc}")
        return 1
    counts = receipt.counts
    print(f"{'Committed and readback-checked' if args.apply else 'Preflight checked (no data copied)'}: {len(counts)} tables, {sum(counts.values())} rows")
    if receipt.omitted_legacy_tables:
        print("Explicit legacy omissions (all retention tables absent, leaving these destination tables empty): " + ", ".join(receipt.omitted_legacy_tables))
    for name, count in counts.items():
        print(f"{name}: {count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
