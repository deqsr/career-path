"""Validate and explicitly publish an editorially approved lesson slice."""

import argparse
import asyncio
import json
import sys
from pathlib import Path

import yaml
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps/api"))

from app.content.review_schema import validate_catalog  # noqa: E402
from app.services.review_catalog import publish_module  # noqa: E402


async def apply(database_url: str, module_id: str, numbers: set[int]) -> int:
    engine = create_async_engine(database_url, pool_pre_ping=True)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            try:
                return await publish_module(session, module_id, lesson_numbers=numbers)
            except Exception:
                await session.rollback()
                raise
    finally:
        await engine.dispose()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--module", required=True)
    parser.add_argument("--lessons", required=True, help="Comma-separated lesson numbers")
    parser.add_argument("--database-url", help="Explicit async URL, required for --apply")
    parser.add_argument("--allow-working-database", action="store_true")
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--dry-run", action="store_true")
    action.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    numbers = {int(part.strip()) for part in args.lessons.split(",")}
    file = ROOT / "apps/api/app/content/review" / f"{args.module}.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    source_module = next((yaml.safe_load(source.read_text(encoding="utf-8"))
                          for source in (ROOT / "apps/api/app/content/modules").glob("*.yaml")
                          if yaml.safe_load(source.read_text(encoding="utf-8")).get("id") == args.module), None)
    if source_module is None:
        parser.error("Unknown module")
    selected = {lesson["id"] for lesson in source_module.get("lessons", [])
                if lesson.get("sequence") in numbers}
    if len(selected) != len(numbers):
        parser.error("Unknown lesson sequence")
    objective_ids = {objective["id"] for objective in data["objectives"] if objective["lesson_id"] in selected}
    subset = {**data,
              "objectives": [objective for objective in data["objectives"] if objective["id"] in objective_ids],
              "items": [item for item in data["items"] if item["objective_id"] in objective_ids]}
    known = {lesson["id"] for source in (ROOT / "apps/api/app/content/modules").glob("*.yaml")
             for lesson in yaml.safe_load(source.read_text(encoding="utf-8")).get("lessons", [])}
    catalog = validate_catalog(subset, known)
    unpublished = [item.item_id for item in catalog.items if item.publication_status != "published"]
    report = {"module": args.module, "lessons": sorted(selected),
              "objectives": len(catalog.objectives), "items": len(catalog.items),
              "editorial_pending": len(unpublished)}
    if args.dry_run:
        print(json.dumps({**report, "mode": "dry_run"}, ensure_ascii=False))
        return 0
    if not args.database_url:
        parser.error("--apply requires --database-url")
    if unpublished:
        parser.error(f"Selected lessons are awaiting editorial publication: {len(unpublished)} items")
    if ("career.db" in args.database_url.lower() and not args.allow_working_database):
        parser.error("The working career.db requires --allow-working-database after rehearsal")
    created = asyncio.run(apply(args.database_url, args.module, numbers))
    print(json.dumps({**report, "mode": "apply", "created_rows": created}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
