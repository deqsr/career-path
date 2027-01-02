"""Check bundled translations, including reviewed lesson source fingerprints.

Layout: apps/api/app/content/modules/<locale>/<module>.yaml mirrors
apps/api/app/content/modules/<module>.yaml. This is a read-only structural
check, not evidence of human approval or a runtime/publication test.
"""

import sys
from pathlib import Path

from review_translation_preview import MODULES, inspect_module, read_module


def validate(root: Path) -> tuple[int, list[str]]:
    errors = []
    checked = 0
    for translated in sorted(root.glob("*/*.yaml")):
        checked += 1
        source = root / translated.name
        name = f"{translated.parent.name}/{translated.name}"
        if not source.is_file():
            errors.append(f"{name}: no source module")
            continue
        original, source_error = read_module(source)
        copy, translation_error = read_module(translated)
        if source_error:
            errors.append(f"{name}: source {source_error}")
        if translation_error:
            errors.append(f"{name}: translation {translation_error}")
        if original is None or copy is None:
            continue
        rows, module_warnings = inspect_module(original, copy, source.stem)
        errors.extend(f"{name}: {warning}" for warning in module_warnings)
        for lesson, _, _, warnings in rows:
            errors.extend(f"{name}/{lesson['id']}: {warning}" for warning in warnings)
    return checked, errors


def main() -> int:
    checked, errors = validate(MODULES)
    for error in errors:
        print(error)
    print(f"checked {checked} translated modules, {len(errors)} errors")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
