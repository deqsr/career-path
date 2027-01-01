"""Check that a translated curriculum matches the source structure (issue #2).

Layout: apps/api/app/content/modules/<locale>/<module>.yaml mirrors
apps/api/app/content/modules/<module>.yaml.
"""

import sys
from pathlib import Path

import yaml

MODULES = Path(__file__).resolve().parents[1] / "apps/api/app/content/modules"


def lesson_shape(module: dict) -> list[tuple[str, int]]:
    return [(lesson["id"], len(lesson.get("steps", []))) for lesson in module.get("lessons", [])]


def main() -> int:
    errors = []
    checked = 0
    for translated in sorted(MODULES.glob("*/*.yaml")):
        checked += 1
        source = MODULES / translated.name
        name = f"{translated.parent.name}/{translated.name}"
        if not source.exists():
            errors.append(f"{name}: no source module")
            continue
        original = yaml.safe_load(source.read_text(encoding="utf-8"))
        copy = yaml.safe_load(translated.read_text(encoding="utf-8"))
        if copy.get("id") != original.get("id"):
            errors.append(f"{name}: module id differs")
        if lesson_shape(copy) != lesson_shape(original):
            errors.append(f"{name}: lesson ids or step counts differ")
    for error in errors:
        print(error)
    print(f"checked {checked} translated modules, {len(errors)} errors")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
