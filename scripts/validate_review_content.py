"""Validate authored retention YAML without touching the application database."""

import argparse
import sys
from collections import Counter, defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))


def choice_position_report(items) -> list[str]:
    """Count authored choice positions, separately by status and option count."""
    counts = Counter(item.publication_status for item in items)
    groups = defaultdict(Counter)
    for item in items:
        if item.kind != "choice":
            continue
        options = item.options or []
        position = next(i for i, option in enumerate(options, 1)
                        if option.option_id == item.correct_option_id)
        groups[(item.publication_status, len(options))][position] += 1
    lines = []
    for status, total in sorted(counts.items()):
        choice_count = sum(sum(positions.values()) for (key, _), positions in groups.items() if key == status)
        lines.append(f"  {status}: {total} authored items, {choice_count} choice items")
        for (key, size), positions in sorted(groups.items()):
            if key == status:
                distribution = ", ".join(f"{i}={positions[i]}" for i in range(1, size + 1))
                lines.append(f"    {size} options: {sum(positions.values())} choices; correct positions {distribution}")
    if not lines:
        lines.append("  No authored items in selected slice")
    return lines


def main() -> int:
    from app.content.review_schema import validate_catalog

    parser = argparse.ArgumentParser()
    parser.add_argument("--module", help="One curriculum module ID; default checks every bank")
    parser.add_argument("--lessons", help="Comma-separated lesson numbers for a pilot slice")
    parser.add_argument("--choice-positions", action="store_true",
                        help="Report authored correct-option positions as editorial evidence only")
    args = parser.parse_args()
    modules_dir = ROOT / "apps" / "api" / "app" / "content" / "modules"
    review_dir = ROOT / "apps" / "api" / "app" / "content" / "review"
    files = [review_dir / f"{args.module}.yaml"] if args.module else sorted(review_dir.glob("*.yaml"))
    if not files:
        parser.error("No authored review banks found")
    for bank_file in files:
        if not bank_file.is_file():
            parser.error(f"Missing authored bank: {bank_file}")
        curriculum_file = modules_dir / bank_file.name
        curriculum = yaml.safe_load(curriculum_file.read_text(encoding="utf-8"))
        known = {lesson["id"] for lesson in curriculum["lessons"]}
        bank = yaml.safe_load(bank_file.read_text(encoding="utf-8"))
        if args.lessons:
            numbers = {int(part.strip()) for part in args.lessons.split(",")}
            selected = {lesson["id"] for lesson in curriculum["lessons"]
                        if lesson.get("sequence") in numbers}
            if len(selected) != len(numbers):
                parser.error(f"Unknown selected lesson sequences: {sorted(numbers)}")
            objective_ids = {objective["id"] for objective in bank["objectives"] if objective["lesson_id"] in selected}
            bank = dict(bank)
            bank["objectives"] = [objective for objective in bank["objectives"] if objective["id"] in objective_ids]
            bank["items"] = [item for item in bank["items"] if item["objective_id"] in objective_ids]
        parsed = validate_catalog(bank, known)
        print(f"{bank_file.name}: {len(parsed.objectives)} objectives, {len(parsed.items)} items OK")
        if args.choice_positions:
            for line in choice_position_report(parsed.items):
                print(line)
    if args.choice_positions:
        print("Authored YAML order only; not learner-facing order, observed learner effect, editorial approval or grade.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
