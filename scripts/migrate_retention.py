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
            card_owners = (
                {str(row.id): row.user_id for row in connection.execute(
                    text("SELECT id, user_id FROM review_cards")
                )}
                if "review_cards" in tables else {}
            )
            for table in SOURCES:
                if table not in tables:
                    report["sources"][table] = {"rows": 0, "missing_table": True}
                    continue
                columns = ("id, source_id" if table == "review_cards" else
                           "id, card_id, user_id" if table == "review_logs" else "id")
                rows = connection.execute(text(f'SELECT {columns} FROM "{table}" ORDER BY id')).mappings().all()
                report["sources"][table] = {"rows": len(rows), "missing_table": False}
                existing_ids = set(connection.execute(
                    select(LegacyImportMap.legacy_id).where(
                        LegacyImportMap.legacy_table == table,
                        LegacyImportMap.target_type == "legacy_history",
                    )
                ).scalars())
                pending: list[dict] = []
                for row in rows:
                    legacy_id = str(row["id"])
                    target_type = "legacy_history"
                    mapped_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"career-path:{table}:{legacy_id}:{target_type}"))
                    if legacy_id in existing_ids:
                        report["existing"] += 1
                        continue
                    # Every legacy row remains historical. A rating without an
                    # answer cannot qualify as verified retention evidence.
                    resolution = "legacy_only"
                    reason = "no verified answer in legacy record"
                    if table == "review_cards":
                        if not row["source_id"]:
                            resolution = "quarantined"
                            reason = "missing source_id"
                    elif table == "review_logs":
                        card_owner = card_owners.get(str(row["card_id"]))
                        if card_owner is None:
                            resolution = "quarantined"
                            reason = "missing review card"
                        elif card_owner != row["user_id"]:
                            resolution = "quarantined"
                            reason = "review card belongs to another user"
                    report["quarantined" if resolution == "quarantined" else "mapped"] += 1
                    if apply:
                        pending.append({
                            "id": mapped_id, "legacy_table": table, "legacy_id": legacy_id,
                            "target_type": target_type,
                            "target_id": legacy_id if resolution == "legacy_only" else None,
                            "resolution": resolution, "reason": reason,
                        })
                        if len(pending) == 1000:
                            connection.execute(LegacyImportMap.__table__.insert(), pending)
                            pending.clear()
                if pending:
                    connection.execute(LegacyImportMap.__table__.insert(), pending)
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
