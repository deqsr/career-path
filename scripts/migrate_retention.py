"""Inventory and index legacy learning rows on an explicit *copy* of the DB.

This does not invent successful answers or verified review states from ratings.
It never stamps Alembic, drops source rows, or changes XP balances.
"""

import argparse
import json
import uuid
from pathlib import Path

from sqlalchemy import create_engine, inspect, select, text

ROOT = Path(__file__).resolve().parents[1]

SOURCES = (
    "user_lesson_progress", "user_task_progress", "quiz_attempts",
    "review_cards", "review_logs", "notes", "xp_transactions",
)


def _safe_url(value: str) -> str:
    if value.startswith("sqlite:///"):
        path = Path(value.removeprefix("sqlite:///"))
    elif "://" not in value:
        path = Path(value)
    else:
        raise ValueError("Only explicit SQLite copy paths are supported by this rehearsal tool")
    resolved = path.resolve()
    working = (ROOT / "apps/api/career.db").resolve()
    if resolved == working or resolved.name.lower() == "career.db":
        raise ValueError("Refusing the working career.db; supply a disposable copy")
    if not resolved.is_file():
        raise ValueError("Database copy does not exist")
    return f"sqlite:///{resolved.as_posix()}"


def inspect_legacy(database: str, apply: bool = False) -> dict:
    import sys

    sys.path.insert(0, str(ROOT / "apps" / "api"))
    from app.db.models import LegacyImportMap

    engine = create_engine(_safe_url(database))
    try:
        with engine.begin() as connection:
            tables = set(inspect(connection).get_table_names())
            if "legacy_import_map" not in tables:
                raise ValueError("Retention migration 0003 must be applied to the copy first")
            report: dict = {"mode": "apply" if apply else "dry_run", "sources": {},
                            "mapped": 0, "quarantined": 0, "existing": 0}
            for table in SOURCES:
                if table not in tables:
                    report["sources"][table] = {"rows": 0, "missing_table": True}
                    continue
                ids = [str(row[0]) for row in connection.execute(text(f'SELECT id FROM "{table}" ORDER BY id'))]
                report["sources"][table] = {"rows": len(ids), "missing_table": False}
                for legacy_id in ids:
                    target_type = "legacy_history"
                    mapped_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"career-path:{table}:{legacy_id}:{target_type}"))
                    existing = connection.execute(
                        select(LegacyImportMap.id).where(
                            LegacyImportMap.legacy_table == table,
                            LegacyImportMap.legacy_id == legacy_id,
                            LegacyImportMap.target_type == target_type,
                        )
                    ).scalar_one_or_none()
                    if existing:
                        report["existing"] += 1
                        continue
                    # Every legacy row remains historical. A rating without an
                    # answer cannot qualify as verified retention evidence.
                    resolution = "legacy_only"
                    if table == "review_cards":
                        source = connection.execute(
                            text("SELECT source_id FROM review_cards WHERE id=:id"), {"id": legacy_id}
                        ).scalar_one_or_none()
                        if not source:
                            resolution = "quarantined"
                    report["quarantined" if resolution == "quarantined" else "mapped"] += 1
                    if apply:
                        connection.execute(LegacyImportMap.__table__.insert().values(
                            id=mapped_id, legacy_table=table, legacy_id=legacy_id,
                            target_type=target_type, target_id=legacy_id if resolution == "legacy_only" else None,
                            resolution=resolution,
                            reason="no verified answer in legacy record" if resolution == "legacy_only" else "missing source_id",
                        ))
            return report
    finally:
        engine.dispose()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--database", required=True, help="Path to an explicit disposable SQLite copy")
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--dry-run", action="store_true")
    action.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    print(json.dumps(inspect_legacy(args.database, apply=args.apply), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
