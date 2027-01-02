"""Report editorial review drafts; read-only, never publishes or updates a catalog."""

import argparse
import sys
from collections import Counter
from copy import deepcopy
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))


def read_mapping(path: Path) -> dict:
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"{path.name}: expected a YAML mapping")
    return data


def inspect_draft(data: dict, known: set[str], existing: dict) -> tuple[list[str], list[str]]:
    """Return coverage/status lines and blockers; never mutate any source mapping."""
    from app.content.review_schema import ReviewCatalog, validate_catalog

    report = []
    errors = []
    try:
        catalog = ReviewCatalog.model_validate(data)
    except ValueError as error:
        return report, [f"Schema/status error: {error}"]

    status = Counter(item.publication_status for item in catalog.items)
    report.append(
        f"{len(catalog.objectives)} objectives, {len(catalog.items)} items; "
        + ", ".join(f"{key}={count}" for key, count in sorted(status.items()))
    )
    report.append(f"Editorial review outstanding: {status.get('draft', 0)} draft items")
    for item in catalog.items:
        if item.publication_status != "draft":
            errors.append(f"{item.item_id}: nested editorial supplement must remain draft")
    if not catalog.objectives or not catalog.items:
        errors.append("Draft must contain objectives and items")

    objective_ids = {row["id"] for row in existing.get("objectives", [])}
    item_ids = {row["item_id"] for row in existing.get("items", [])}
    active_goals = Counter(
        row["lesson_id"] for row in existing.get("objectives", [])
        if row.get("lesson_id")
    )
    lesson_goals = Counter(obj.lesson_id for obj in catalog.objectives)
    variants = Counter(item.objective_id for item in catalog.items)
    for lesson_id, count in sorted(lesson_goals.items(), key=lambda pair: str(pair[0])):
        total = count + active_goals[lesson_id]
        report.append(f"  {lesson_id}: {count} draft objectives ({total} after combining)")
        if not 3 <= total <= 5:
            errors.append(f"{lesson_id}: expected 3..5 combined objectives, found {total}")
    for objective in catalog.objectives:
        count = variants[objective.id]
        report.append(f"    {objective.id}: {count} variants")
        if count < 2:
            errors.append(f"{objective.id}: needs at least 2 authored variants, found {count}")
        if objective.id in objective_ids:
            errors.append(f"{objective.id}: objective ID already in active bank; reconcile manually")
    for item in catalog.items:
        if item.item_id in item_ids:
            errors.append(f"{item.item_id}: item ID already in active bank; reconcile manually")
    if existing.get("module_id") not in (None, catalog.module_id):
        errors.append("Active bank module_id does not match draft")

    # The release gate counts only validated/published items. Project draft rows
    # to validated IN MEMORY solely to check the combined structural semantics.
    # Never write this projection, and never pass it to publication code.
    if not errors:
        combined = deepcopy(existing) if existing else {
            "module_id": catalog.module_id,
            "catalog_revision": catalog.catalog_revision,
            "objectives": [],
            "items": [],
        }
        combined["objectives"].extend(deepcopy(data["objectives"]))
        draft_items = deepcopy(data["items"])
        for item in draft_items:
            item["publication_status"] = "validated"
        combined["items"].extend(draft_items)
        try:
            validate_catalog(combined, known)
        except ValueError as error:
            errors.append(f"Combined structural/reference check: {error}")
    return report, errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--module", help="Only supplements with this module_id")
    args = parser.parse_args()
    content = ROOT / "apps/api/app/content"
    draft_dir = content / "review/drafts"
    draft_files = sorted(draft_dir.glob("*.yaml"))
    scanned = 0
    failures = 0
    # Track collisions between multiple supplements for a module, without
    # pretending those supplements have joined the active bank.
    draft_ids: dict[str, set[tuple[str, str]]] = {}
    for path in draft_files:
        try:
            data = read_mapping(path)
            module = data.get("module_id")
            if not isinstance(module, str) or not module.replace("-", "").isalnum():
                raise ValueError("module_id must contain only letters, digits or hyphens")
            if args.module and args.module != module:
                continue
            scanned += 1
            curriculum = read_mapping(content / "modules" / f"{module}.yaml")
            if curriculum.get("id") != module:
                raise ValueError("curriculum module ID mismatch")
            known = {lesson["id"] for lesson in curriculum["lessons"]}
            active_path = content / "review" / f"{module}.yaml"
            active = read_mapping(active_path) if active_path.exists() else {}
            report, errors = inspect_draft(data, known, active)
            if not errors:
                seen = draft_ids.setdefault(module, set())
                for kind, key, section in (
                    ("objective", "id", "objectives"),
                    ("item", "item_id", "items"),
                ):
                    for row in data[section]:
                        marker = (kind, row[key])
                        if marker in seen:
                            errors.append(f"{kind} {row[key]} duplicates another supplement")
                        seen.add(marker)
            print(f"\n{path.name} ({module})")
            for line in report:
                print(line)
            for error in errors:
                print(f"  BLOCKER: {error}")
            if errors:
                failures += 1
            else:
                print("  Draft structure OK; human editorial review still required.")
        except (OSError, KeyError, TypeError, ValueError, yaml.YAMLError) as error:
            print(f"\n{path.name}: BLOCKER: {error}")
            failures += 1
    if not scanned and not failures:
        print("No matching draft supplements found.")
    print(f"\nDraft reports: {scanned}; with blockers: {failures}. No files or database changed.")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
