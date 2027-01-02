"""Read-only human review preview for bundled lesson translations.

Run with the API environment's PyYAML installed:
    python scripts/review_translation_preview.py
    python scripts/review_translation_preview.py --module python-core --lesson lesson-python-core-1
    python scripts/review_translation_preview.py --module python-core --show-prose

Reports markers, not editorial approval. Never writes drafts, status, or runtime data.
"""

import argparse
import re
from collections import Counter
from pathlib import Path
from typing import Any

import yaml
from validate_translations import MODULES, lesson_shape

_SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
_LOCALE = re.compile(r"[a-z]{2,3}(?:-[a-z0-9]{2,8})?")
_PROSE = {"title", "outcome", "content_markdown", "steps", "translation_status"}
_STEP_PROSE = {"title", "content"}


def read_module(path: Path) -> tuple[dict | None, str | None]:
    try:
        document = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, yaml.YAMLError):
        return None, "cannot read or parse YAML"
    if not isinstance(document, dict):
        return None, "module must be a mapping"
    return document, None


def lesson_rows(module: dict, label: str) -> tuple[list[dict], list[str]]:
    rows = module.get("lessons")
    if not isinstance(rows, list):
        return [], [f"{label}: lessons must be a list"]
    if any(not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"] for row in rows):
        return [], [f"{label}: lesson is missing a valid ID or mapping"]
    counts = Counter(row["id"] for row in rows)
    if any(count > 1 for count in counts.values()):
        return [], [f"{label}: duplicate lesson IDs"]
    return rows, []


def fields_except(row: dict, excluded: set[str]) -> dict:
    return {key: value for key, value in row.items() if key not in excluded}


def steps_for(lesson: dict) -> list | None:
    value = lesson.get("steps", [])
    return value if isinstance(value, list) else None


def step_label(step: Any, position: int) -> str:
    if not isinstance(step, dict):
        return f"position {position} (missing or invalid step)"
    if step.get("id") is not None:
        return f"position {position}, authored ID {step['id']!r}"
    return f"position {position} (no authored step ID)"


def lesson_warnings(source: dict, target: dict) -> list[str]:
    warnings = []
    if fields_except(source, _PROSE) != fields_except(target, _PROSE):
        warnings.append("non-prose lesson fields differ (canonical metadata/exercises must be reviewed)")
    for field in ("title", "outcome", "content_markdown"):
        original = source.get(field, "")
        translated = target.get(field, "")
        if not isinstance(translated, str) or ((field == "title" or original) and not translated.strip()):
            warnings.append(f"missing or invalid translated {field}")
    original_steps, translated_steps = steps_for(source), steps_for(target)
    if original_steps is None or translated_steps is None:
        return warnings + ["steps must be lists"]
    if len(original_steps) != len(translated_steps):
        warnings.append("step count differs")
    for position, (original, translated) in enumerate(zip(original_steps, translated_steps), 1):
        if not isinstance(original, dict) or not isinstance(translated, dict):
            warnings.append(f"step {position}: source and translation must be mappings")
            continue
        if original.get("id") != translated.get("id"):
            warnings.append(f"step {position}: authored ID differs")
        if fields_except(original, _STEP_PROSE) != fields_except(translated, _STEP_PROSE):
            warnings.append(f"step {position}: canonical non-prose fields differ")
        for field in ("title", "content"):
            value = translated.get(field, "")
            if not isinstance(value, str) or ((field == "title" or original.get(field)) and not value.strip()):
                warnings.append(f"step {position}: missing or invalid translated {field}")
    return warnings


def inspect_module(
    original: dict, translated: dict | None, slug: str
) -> tuple[list[tuple[dict, dict | None, str, list[str]]], list[str]]:
    source_rows, warnings = lesson_rows(original, "source")
    if original.get("id") != slug:
        warnings.append("source module ID differs from filename")
    if translated is None:
        return [(row, None, "missing-translation", []) for row in source_rows], warnings

    target_rows, target_errors = lesson_rows(translated, "translation")
    warnings.extend(target_errors)
    if translated.get("id") != original.get("id"):
        warnings.append("translated module ID differs from source")
    if not target_errors and [row["id"] for row in source_rows] != [row["id"] for row in target_rows]:
        warnings.append("lesson IDs or order differ")
        source_ids = {row["id"] for row in source_rows}
        target_ids = {row["id"] for row in target_rows}
        if source_ids - target_ids:
            warnings.append(f"missing translated lesson IDs: {sorted(source_ids - target_ids)!r}")
        if target_ids - source_ids:
            warnings.append(f"extra translated lesson IDs: {sorted(target_ids - source_ids)!r}")
    # Keep the existing validator's lesson/step-count contract, with safe shape guards.
    if (
        not target_errors
        and all(steps_for(row) is not None for row in source_rows + target_rows)
        and lesson_shape({"lessons": source_rows}) != lesson_shape({"lessons": target_rows})
    ):
        warnings.append("lesson IDs or step counts differ (validator contract)")
    target_by_id = {row["id"]: row for row in target_rows}
    result = []
    for original_lesson in source_rows:
        target = target_by_id.get(original_lesson["id"])
        if target is None:
            result.append((original_lesson, None, "missing-translation", []))
            continue
        marker = target.get("translation_status")
        status = marker if marker in ("draft", "reviewed") else "missing-status" if marker is None else "invalid-status"
        problems = lesson_warnings(original_lesson, target)
        if status == "invalid-status":
            problems.append("unexpected translation_status value")
        result.append((original_lesson, target, status, problems))
    return result, warnings


def show_field(label: str, value: Any) -> None:
    print(f"    {label}:")
    if isinstance(value, str):
        for line in value.splitlines() or [""]:
            print(f"      {line}")
    else:
        print("      <missing or invalid>")


def show_prose(source: dict, target: dict | None) -> None:
    for field in ("title", "outcome", "content_markdown"):
        if field != "content_markdown" or field in source or (target is not None and field in target):
            show_field(f"source {field}", source.get(field))
            show_field(f"translation {field}", (target or {}).get(field))
    source_steps, target_steps = steps_for(source) or [], steps_for(target or {}) or []
    for i in range(max(len(source_steps), len(target_steps))):
        a = source_steps[i] if i < len(source_steps) else None
        b = target_steps[i] if i < len(target_steps) else None
        print(f"    Step source: {step_label(a, i + 1)}; translation: {step_label(b, i + 1)}")
        for field in ("title", "content"):
            show_field(f"source {field}", a.get(field) if isinstance(a, dict) else None)
            show_field(f"translation {field}", b.get(field) if isinstance(b, dict) else None)


def report(root: Path, locale: str, module: str | None, lesson: str | None, prose: bool) -> int:
    locale_dir = root / locale
    source_files = sorted(root.glob("*.yaml"))
    target_files = sorted(locale_dir.glob("*.yaml"))
    slugs = sorted({path.stem for path in source_files + target_files})
    if module:
        slugs = [slug for slug in slugs if slug == module]
    if not slugs:
        print("No matching bundled module files.")
        return 1
    print(f"Human translation review preview: source → {locale}; markers are not approval.")
    counts: Counter[str] = Counter()
    pending = []
    issues = 0
    for slug in slugs:
        source_path, target_path = root / f"{slug}.yaml", locale_dir / f"{slug}.yaml"
        if not source_path.is_file():
            print(f"{slug}: WARNING: translation has no source module")
            issues += 1
            continue
        original, error = read_module(source_path)
        if error or original is None:
            print(f"{slug}: WARNING: source {error}")
            issues += 1
            continue
        translated = None
        if target_path.is_file():
            translated, error = read_module(target_path)
            if error:
                print(f"{slug}: WARNING: translation {error}")
                issues += 1
        rows, module_warnings = inspect_module(original, translated, slug)
        for warning in module_warnings:
            print(f"{slug}: WARNING: {warning}")
            issues += 1
        for a, b, status, warnings in rows:
            if lesson and a["id"] != lesson:
                continue
            counts[status] += 1
            marker = repr(b["translation_status"]) if b is not None and "translation_status" in b else "<missing>"
            print(f"  {slug}/{a['id']}: {status} (recorded marker: {marker})")
            for warning in warnings:
                print(f"    WARNING: {warning}")
                issues += 1
            if status != "reviewed" or warnings or module_warnings:
                pending.append((slug, a["id"], status, bool(warnings or module_warnings)))
            if prose:
                show_prose(a, b)
    if not counts:
        print("No matching source lessons.")
        return 1
    print("\nRecorded status counts:", ", ".join(f"{key}={count}" for key, count in sorted(counts.items())))
    print(f"Pending human review or structural re-check ({len(pending)}):")
    for slug, lesson_id, status, structural in pending:
        suffix = ", structural re-check" if structural else ""
        print(f"  {slug}/{lesson_id}: {status}{suffix}")
    print(f"Structural warnings: {issues}. No files changed; no translation promoted.")
    return 1 if issues else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--locale", default="en", help="bundled translation locale (default en)")
    parser.add_argument("--module", help="canonical module ID")
    parser.add_argument("--lesson", help="exact authored lesson ID; also shows prose")
    parser.add_argument("--show-prose", action="store_true", help="show full source and translation lesson prose")
    args = parser.parse_args()
    if not _LOCALE.fullmatch(args.locale) or args.locale == "uk":
        parser.error("choose a non-source locale tag")
    if args.module and not _SLUG.fullmatch(args.module):
        parser.error("module must be a canonical slug")
    return report(MODULES, args.locale, args.module, args.lesson, args.show_prose or bool(args.lesson))


if __name__ == "__main__":
    raise SystemExit(main())
