"""Read-only authoring gate for non-runtime review-bank drafts.

Run: python scripts/inspect_review_drafts.py --module ai-backend
Passing checks describe draft structure only, not editorial validation or publication.
Drafts live outside the runtime review-bank directory and are never loaded by the API.
"""

import argparse
import re
import sys
from collections import Counter
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))
_SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def inspect_draft(canonical, draft, module_id, known_lesson_ids):
    """Check authored draft schema, completeness and links without changing any status."""
    from app.content.review_schema import ReviewCatalog, validate_catalog

    base = validate_catalog(canonical, known_lesson_ids)
    candidate = ReviewCatalog.model_validate(draft)
    if base.module_id != module_id or candidate.module_id != module_id:
        raise ValueError("module identity differs")
    if candidate.catalog_revision != base.catalog_revision:
        raise ValueError("draft base catalogue revision differs; re-check against current source")
    if not candidate.objectives or not candidate.items:
        raise ValueError("draft must contain objectives and items")
    if any(item.publication_status != "draft" for item in candidate.items):
        raise ValueError("non-runtime draft items must remain draft")

    # Never shadow canonical IDs or extend a published objective in this draft.
    base_goals = {objective.id for objective in base.objectives}
    base_items = {item.item_id for item in base.items}
    base_lessons = {objective.lesson_id for objective in base.objectives}
    goals = {objective.id: objective for objective in candidate.objectives}
    item_ids = {item.item_id for item in candidate.items}
    if len(goals) != len(candidate.objectives) or goals.keys() & base_goals:
        raise ValueError("duplicate or existing objective ID")
    if len(item_ids) != len(candidate.items) or item_ids & base_items:
        raise ValueError("duplicate or existing item ID")

    lesson_counts = Counter()
    item_counts = Counter()
    choice_positions = Counter()
    families = {}
    base_families = {item.variant_family_id for item in base.items}
    option_ids = {option.option_id for item in base.items for option in item.options or []}
    for objective in candidate.objectives:
        prerequisites = set(objective.prerequisite_lesson_ids)
        lesson = objective.lesson_id
        if (not lesson or lesson not in known_lesson_ids or lesson in base_lessons
                or objective.owner_user_id is not None or lesson not in prerequisites
                or not prerequisites <= known_lesson_ids):
            raise ValueError(f"invalid or already-covered draft lesson for {objective.id}")
        lesson_counts[lesson] += 1

    for item in candidate.items:
        objective = goals.get(item.objective_id)
        if not objective:
            raise ValueError(f"unknown objective {item.objective_id}")
        required = set(item.required_lesson_ids)
        if (item.version != 1 or item.source_type != "lesson"
                or item.source_id != objective.lesson_id or item.owner_user_id is not None
                or not set(objective.prerequisite_lesson_ids) <= required
                or not required <= known_lesson_ids):
            raise ValueError(f"invalid lesson/prerequisites/version for {item.item_id}")
        family_owner = families.setdefault(item.variant_family_id, objective.id)
        if family_owner != objective.id or item.variant_family_id in base_families:
            raise ValueError("draft variant family shared by distinct or existing objectives")
        for position, option in enumerate(item.options or [], 1):
            if item.kind == "choice" and option.option_id == item.correct_option_id:
                choice_positions[position] += 1
            if option.option_id in option_ids:
                raise ValueError(f"duplicate or existing option ID {option.option_id}")
            option_ids.add(option.option_id)
        item_counts[objective.id] += 1

    if any(not 3 <= count <= 5 for count in lesson_counts.values()):
        raise ValueError("each proposed lesson needs 3..5 draft objectives")
    if any(item_counts[goal] < 2 for goal in goals):
        raise ValueError("each proposed objective needs two distinct draft items")
    for goal in goals:
        if len({item.variant_family_id for item in candidate.items if item.objective_id == goal}) != 1:
            raise ValueError(f"objective {goal} has inconsistent variant family")
    return {
        "module": module_id, "lessons": dict(lesson_counts),
        "objectives": len(candidate.objectives), "draft_items": len(candidate.items),
        "choice_correct_positions": dict(sorted(choice_positions.items())),
        "canonical_items": len(base.items),
        "canonical_published": sum(item.publication_status == "published" for item in base.items),
    }


def read_mapping(path):
    from app.content.locales import _UniqueKeyLoader

    data = yaml.load(path.read_text(encoding="utf-8"), Loader=_UniqueKeyLoader)
    if not isinstance(data, dict):
        raise ValueError("expected a YAML mapping")
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--module", required=True)
    args = parser.parse_args()
    if not _SLUG.fullmatch(args.module):
        parser.error("choose an exact module slug")
    content = ROOT / "apps" / "api" / "app" / "content"
    try:
        module = read_mapping(content / "modules" / f"{args.module}.yaml")
        if module.get("id") != args.module:
            raise ValueError("curriculum module differs from filename")
        known = {lesson["id"] for lesson in module["lessons"]}
        canonical = read_mapping(content / "review" / f"{args.module}.yaml")
        draft = read_mapping(ROOT / "docs" / "review-drafts" / f"{args.module}.yaml")
        result = inspect_draft(canonical, draft, args.module, known)
    except (OSError, UnicodeError, ValueError, TypeError, KeyError, RecursionError, yaml.YAMLError) as exc:
        print(f"Draft blocked: {exc}", file=sys.stderr)
        return 1
    for lesson_id, count in sorted(result["lessons"].items()):
        print(f"{lesson_id}: {count} proposed objectives")
    print(f"{result['objectives']} proposed objectives, {result['draft_items']} draft items; "
          f"canonical bank {result['canonical_items']} items ({result['canonical_published']} published).")
    positions = result["choice_correct_positions"]
    if positions:
        print("Draft choice correct-answer positions (1-based): " +
              ", ".join(f"{position}={count}" for position, count in positions.items()))
        if len(positions) == 1 and sum(positions.values()) > 1:
            print("Editorial advisory: every choice answer is in the same position. Review answer ordering; this is not a structural approval.")
    print("Draft structure checked; human editorial review and publication are still required. No files or DB changed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
