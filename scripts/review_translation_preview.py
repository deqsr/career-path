"""Read-only human review preview for bundled lesson translations.

Run with the API environment's PyYAML installed:
    python scripts/review_translation_preview.py
    python scripts/review_translation_preview.py --module python-core --lesson lesson-python-core-1
    python scripts/review_translation_preview.py --module python-core --show-prose

    python scripts/review_translation_preview.py --tasks --module python-core
    python scripts/review_translation_preview.py --tasks --task py-task-calculator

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



_TASK_SUPPLEMENTS = Path(__file__).resolve().parents[1] / "docs/localization-drafts"
_TASK_FILE = re.compile(r"([a-z0-9]+(?:-[a-z0-9]+)*)-task-statements\.([a-z]{2,3}(?:-[a-z0-9]{2,8})?)\.yaml")
_SUPPLEMENT_KEYS = {"source_commit", "module_id", "source_locale", "target_locale", "tasks"}
_TASK_ROW_KEYS = {
    "id", "source_task_position", "target_lesson_id", "source_title", "source_brief",
    "title", "brief", "task_translation_status",
}


class _UniqueKeyLoader(yaml.SafeLoader):
    """Reject duplicate mapping keys in sensitive editorial supplements."""


def _unique_mapping(loader, node, deep=False):
    pairs = loader.construct_pairs(node, deep=deep)
    result = {}
    for key, value in pairs:
        try:
            duplicate = key in result
        except TypeError as exc:
            raise yaml.YAMLError("invalid mapping key") from exc
        if duplicate:
            raise yaml.YAMLError("duplicate mapping key")
        result[key] = value
    return result


_UniqueKeyLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _unique_mapping)


def read_task_supplement(path: Path) -> tuple[dict | None, str | None]:
    try:
        document = yaml.load(path.read_text(encoding="utf-8"), Loader=_UniqueKeyLoader)
    except (OSError, UnicodeError, yaml.YAMLError):
        return None, "cannot read or parse unique-key YAML"
    if not isinstance(document, dict):
        return None, "supplement must be a mapping"
    return document, None


def _identified_tasks(document: dict, label: str) -> tuple[list[dict], list[str]]:
    tasks = document.get("tasks")
    if not isinstance(tasks, list):
        return [], [f"{label}: tasks must be a list"]
    if any(not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"] for row in tasks):
        return [], [f"{label}: task is missing a valid ID or mapping"]
    return tasks, []


def inspect_task_supplement(
    original: dict, supplement: dict | None, slug: str, locale: str,
) -> tuple[list[tuple[dict, dict | None, str, list[str]]], list[str]]:
    """Compare a non-runtime statement supplement to the complete current source task list."""
    source_rows, warnings = _identified_tasks(original, "source")
    if original.get("id") != slug:
        warnings.append("source module ID differs from filename")
    if len({row["id"] for row in source_rows}) != len(source_rows):
        return [], warnings + ["source: duplicate task IDs"]
    if supplement is None:
        return [(row, None, "missing-translation", []) for row in source_rows], warnings

    if set(supplement) != _SUPPLEMENT_KEYS:
        warnings.append("supplement has missing or unexpected top-level fields")
    if supplement.get("module_id") != slug:
        warnings.append("supplement module ID differs from source")
    if supplement.get("source_locale") != "uk" or supplement.get("target_locale") != locale:
        warnings.append("supplement locale identity differs")
    revision = supplement.get("source_commit")
    if not isinstance(revision, str) or not re.fullmatch(r"[0-9a-f]{40}", revision):
        warnings.append("source_commit must be a recorded 40-character Git SHA")
    target_rows, target_errors = _identified_tasks(supplement, "supplement")
    warnings.extend(target_errors)
    counts = Counter(row["id"] for row in target_rows)
    if any(value > 1 for value in counts.values()):
        warnings.append("supplement: duplicate task IDs")
    source_ids = [row["id"] for row in source_rows]
    target_ids = [row["id"] for row in target_rows]
    if set(target_ids) - set(source_ids):
        warnings.append("supplement includes unknown task IDs; current source may differ from pinned draft")
    # Partial supplements are valid only as a source-ordered subsequence.
    expected_order = [task_id for task_id in source_ids if task_id in counts]
    if target_ids != expected_order:
        warnings.append("supplement task IDs or source order differ")
    target_by_id = {row["id"]: row for row in target_rows if counts[row["id"]] == 1}
    result = []
    for position, source in enumerate(source_rows, 1):
        target = target_by_id.get(source["id"])
        if target is None:
            result.append((source, None, "missing-translation", []))
            continue
        problems = []
        # Any extra field (including code, criteria, hints, or grading metadata)
        # is an error even if its value happens to match the canonical source.
        if set(target) != _TASK_ROW_KEYS:
            problems.append("task row has missing or unexpected fields; only statement-review fields are allowed")
        if type(target.get("source_task_position")) is not int or target["source_task_position"] != position:
            problems.append("source task position differs")
        if target.get("target_lesson_id") != source.get("target_lesson_id"):
            problems.append("target lesson ID differs")
        for field in ("title", "brief"):
            source_value = source.get(field)
            if not isinstance(source_value, str) or target.get(f"source_{field}") != source_value:
                problems.append(f"recorded source {field} differs")
            proposed = target.get(field)
            if not isinstance(proposed, str) or not proposed.strip():
                problems.append(f"missing or invalid translated {field}")
            elif locale == "en" and not re.search(r"[A-Za-z]", proposed):
                problems.append(f"translated {field} has no English-letter signal")
        marker = target.get("task_translation_status")
        status = marker if marker in ("draft", "reviewed") else "missing-status" if marker is None else "invalid-status"
        if status not in ("draft", "reviewed"):
            problems.append("task_translation_status must be draft or reviewed")
        result.append((source, target, status, problems))
    return result, warnings


def report_task_supplements(
    root: Path, drafts: Path, locale: str, module: str | None, task: str | None, prose: bool,
) -> int:
    source_slugs = {path.stem for path in root.glob("*.yaml")}
    supplement_slugs = {
        match[1] for path in drafts.glob(f"*-task-statements.{locale}.yaml")
        if (match := _TASK_FILE.fullmatch(path.name)) and match[2] == locale
    }
    slugs = sorted(source_slugs | supplement_slugs)
    if module:
        slugs = [slug for slug in slugs if slug == module]
    if not slugs:
        print("No matching task supplement or source module files.")
        return 1
    print(f"Task statement editorial preview: source → {locale}; markers are not approval.")
    counts: Counter[str] = Counter()
    pending = 0
    issues = 0
    found = False
    for slug in slugs:
        source_path = root / f"{slug}.yaml"
        target_path = drafts / f"{slug}-task-statements.{locale}.yaml"
        if not source_path.is_file():
            print(f"{slug}: WARNING: supplement has no current source module")
            issues += 1
            continue
        original, error = read_module(source_path)
        if error or original is None:
            print(f"{slug}: WARNING: source {error}")
            issues += 1
            continue
        supplement = None
        if target_path.is_file():
            supplement, error = read_task_supplement(target_path)
            if error:
                print(f"{slug}: WARNING: supplement {error}")
                issues += 1
        rows, module_warnings = inspect_task_supplement(original, supplement, slug, locale)
        for warning in module_warnings:
            print(f"{slug}: WARNING: {warning}")
            issues += 1
        coverage = sum(target is not None for _, target, _, _ in rows)
        print(f"{slug}: statement coverage {coverage}/{len(rows)}; missing {len(rows) - coverage}")
        for source, target, status, warnings in rows:
            counts[status] += 1
            issues += len(warnings)
            if status != "reviewed" or warnings or module_warnings:
                pending += 1
            # Validate every row even when a particular task was selected for prose.
            if not task or source["id"] == task:
                found = True
                print(f"  {slug}/{source['id']}: {status}")
                if prose:
                    # Never include non-prose fields or unknown supplement keys.
                    for field in ("title", "brief"):
                        show_field(f"source {field}", source.get(field))
                        show_field(f"translation {field}", (target or {}).get(field))
            for warning in warnings:
                print(f"    WARNING {slug}/{source['id']}: {warning}")
    if not found:
        print("No matching source task.")
        return 1
    print("Recorded task status counts:", ", ".join(f"{key}={count}" for key, count in sorted(counts.items())))
    print(f"Pending human review or structural re-check: {pending}")
    print(f"Structural warnings: {issues}. No files changed; no translation promoted.")
    return 1 if issues else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--locale", default="en", help="bundled translation locale (default en)")
    parser.add_argument("--module", help="canonical module ID")
    parser.add_argument("--lesson", help="exact authored lesson ID; also shows prose")
    parser.add_argument("--show-prose", action="store_true", help="show source and translated prose")
    parser.add_argument("--tasks", action="store_true", help="inspect non-runtime task statement supplements")
    parser.add_argument("--task", help="exact authored task ID; also shows statement prose")
    args = parser.parse_args()
    if not _LOCALE.fullmatch(args.locale) or args.locale == "uk":
        parser.error("choose a non-source locale tag")
    if args.module and not _SLUG.fullmatch(args.module):
        parser.error("module must be a canonical slug")
    if (args.tasks or args.task) and args.lesson:
        parser.error("choose task or lesson preview, not both")
    if args.tasks or args.task:
        return report_task_supplements(
            MODULES, _TASK_SUPPLEMENTS, args.locale, args.module, args.task, args.show_prose or bool(args.task),
        )
    return report(MODULES, args.locale, args.module, args.lesson, args.show_prose or bool(args.lesson))


if __name__ == "__main__":
    raise SystemExit(main())
