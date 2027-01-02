"""Read-only human review preview for bundled lesson translations.

Run with the API environment's PyYAML installed:
    python scripts/review_translation_preview.py
    python scripts/review_translation_preview.py --module python-core --lesson lesson-python-core-1
    python scripts/review_translation_preview.py --module python-core --show-prose

    python scripts/review_translation_preview.py --tasks --module python-core
    python scripts/review_translation_preview.py --tasks --task py-task-calculator

    python scripts/review_translation_preview.py --quizzes --module python-core
    python scripts/review_translation_preview.py --quiz quiz-algo-1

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



_QUIZ_FILE = re.compile(
    r"([a-z0-9]+(?:-[a-z0-9]+)*)-(quiz-display|quiz-questions|quizzes)\.([a-z]{2,3}(?:-[a-z0-9]{2,8})?)\.yaml"
)
_QUIZ_TOP = {"source_commit", "module_id", "source_locale", "target_locale", "quizzes"}
_QUIZ_COMMON = {
    "id", "source_quiz_position", "source_prompt", "source_options", "source_explanation",
    "prompt", "options", "correct_index", "explanation", "quiz_translation_status",
}
_QUIZ_SOURCE_FIELDS = {"id", "prompt", "options", "correct_index", "explanation", "difficulty", "lesson_id"}


def _quiz_convention(row: dict, file_format: str) -> str | None:
    """Accept only explicit conventions observed in the authored supplements."""
    keys = set(row)
    if file_format == "quiz-display" and keys in (_QUIZ_COMMON, _QUIZ_COMMON | {"source_difficulty"}):
        return "display"
    if file_format == "quizzes":
        if keys in (_QUIZ_COMMON | {"source_correct_index"},
                    _QUIZ_COMMON | {"source_correct_index", "source_difficulty"}):
            return "duplicated-index"
        if keys == _QUIZ_COMMON | {"difficulty"}:
            return "canonical-difficulty"
    if file_format == "quiz-questions":
        expected = _QUIZ_COMMON | {"source_correct_index", "source_difficulty", "source_lesson_id"}
        if keys == expected or keys == expected | {"editorial_note"}:
            return "questions"
    return None


def _identified_quizzes(document: dict, label: str) -> tuple[list[dict], list[str]]:
    quizzes = document.get("quizzes")
    if not isinstance(quizzes, list):
        return [], [f"{label}: quizzes must be a list"]
    if any(not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"] for row in quizzes):
        return [], [f"{label}: quiz is missing a valid ID or mapping"]
    return quizzes, []


def _valid_options(value: Any) -> bool:
    return isinstance(value, list) and len(value) >= 2 and all(
        isinstance(option, str) and bool(option.strip()) for option in value
    )


def inspect_quiz_supplement(
    original: dict, supplement: dict | None, slug: str, locale: str, file_format: str,
) -> tuple[list[tuple[dict, dict | None, str, list[str]]], list[str]]:
    """Read display-only drafts; check canonical answer position without changing it."""
    source_rows, warnings = _identified_quizzes(original, "source")
    if original.get("id") != slug:
        warnings.append("source module ID differs from filename")
    if len({row["id"] for row in source_rows}) != len(source_rows):
        return [], warnings + ["source: duplicate quiz IDs"]
    if supplement is None:
        return [(row, None, "missing-translation", []) for row in source_rows], warnings
    if set(supplement) != _QUIZ_TOP:
        warnings.append("quiz supplement has missing or unexpected top-level fields")
    if supplement.get("module_id") != slug:
        warnings.append("quiz supplement module ID differs")
    if supplement.get("source_locale") != "uk" or supplement.get("target_locale") != locale:
        warnings.append("quiz supplement locale identity differs")
    revision = supplement.get("source_commit")
    if not isinstance(revision, str) or not re.fullmatch(r"[0-9a-f]{40}", revision):
        warnings.append("source_commit must be a recorded 40-character Git SHA")
    target_rows, target_errors = _identified_quizzes(supplement, "supplement")
    warnings.extend(target_errors)
    counts = Counter(row["id"] for row in target_rows)
    if any(value > 1 for value in counts.values()):
        warnings.append("supplement: duplicate quiz IDs")
    source_ids = [row["id"] for row in source_rows]
    target_ids = [row["id"] for row in target_rows]
    if set(target_ids) - set(source_ids):
        warnings.append("supplement includes unknown quiz IDs; current source may differ")
    if target_ids != [quiz_id for quiz_id in source_ids if quiz_id in counts]:
        warnings.append("supplement quiz IDs or source order differ")
    conventions = {_quiz_convention(row, file_format) for row in target_rows}
    if None in conventions:
        warnings.append("supplement has unknown or mismatched quiz row convention")
    if len(conventions - {None}) > 1:
        warnings.append("supplement mixes distinct quiz conventions")
    target_by_id = {row["id"]: row for row in target_rows if counts[row["id"]] == 1}
    result = []
    for position, source in enumerate(source_rows, 1):
        target = target_by_id.get(source["id"])
        if target is None:
            result.append((source, None, "missing-translation", []))
            continue
        problems = []
        convention = _quiz_convention(target, file_format)
        if convention is None:
            problems.append("quiz row has missing or unexpected fields; no runtime fields allowed")
        if set(source) - _QUIZ_SOURCE_FIELDS:
            problems.append("source contains unsupported quiz fields; extend adapter explicitly")
        if type(target.get("source_quiz_position")) is not int or target["source_quiz_position"] != position:
            problems.append("source quiz position differs")
        for field in ("prompt", "explanation"):
            original_value = source.get(field)
            if not isinstance(original_value, str) or target.get(f"source_{field}") != original_value:
                problems.append(f"recorded source {field} differs")
            proposed = target.get(field)
            if not isinstance(proposed, str) or not proposed.strip():
                problems.append(f"missing or invalid translated {field}")
        source_options = source.get("options")
        options = target.get("options")
        if not _valid_options(source_options) or target.get("source_options") != source_options:
            problems.append("recorded ordered source options differ or are invalid")
        if not _valid_options(options) or not isinstance(source_options, list) or len(options) != len(source_options):
            problems.append("translated option count or text differs from required shape")
        elif len({option.strip() for option in options}) != len(options):
            problems.append("duplicate translated options")
        elif _valid_options(source_options) and any(
            option != source_options[index] and source_options.count(option) == 1
            for index, option in enumerate(options)
        ):
            problems.append("source-identical translated option moved to another position")
        # The exact source positional answer key must remain the same; semantic
        # equivalence of translated choices still requires human review.
        correct = source.get("correct_index")
        if (
            type(correct) is not int or not isinstance(source_options, list)
            or not 0 <= correct < len(source_options)
            or type(target.get("correct_index")) is not int or target["correct_index"] != correct
        ):
            problems.append("canonical correct_index differs or is invalid")
        if convention in ("duplicated-index", "questions") and (
            type(target.get("source_correct_index")) is not int or target["source_correct_index"] != correct
        ):
            problems.append("recorded source correct_index differs")
        difficulty_key = "difficulty" if convention == "canonical-difficulty" else "source_difficulty"
        difficulty = source.get("difficulty")
        if (("difficulty" in source and difficulty_key not in target)
                or target.get(difficulty_key) != difficulty
                or type(target.get(difficulty_key)) is not type(difficulty)):
            problems.append("recorded canonical difficulty differs")
        if convention == "questions":
            if target.get("source_lesson_id") != source.get("lesson_id"):
                problems.append("recorded source lesson ID differs")
            if "editorial_note" in target and (
                not isinstance(target["editorial_note"], str) or not target["editorial_note"].strip()
            ):
                problems.append("invalid editorial note")
        elif source.get("lesson_id") is not None:
            problems.append("source lesson ID requires an explicit adapter")
        marker = target.get("quiz_translation_status")
        status = marker if marker in ("draft", "reviewed") else "missing-status" if marker is None else "invalid-status"
        if status not in ("draft", "reviewed"):
            problems.append("quiz_translation_status must be draft or reviewed")
        result.append((source, target, status, problems))
    return result, warnings


def show_quiz_prose(source: dict, target: dict | None) -> None:
    for field in ("prompt", "explanation"):
        show_field(f"source {field}", source.get(field))
        show_field(f"translation {field}", (target or {}).get(field))
    source_options = source.get("options")
    target_options = (target or {}).get("options")
    a = source_options if isinstance(source_options, list) else []
    b = target_options if isinstance(target_options, list) else []
    print(f"    Canonical answer index (zero-based): {source.get('correct_index')!r}")
    for i in range(max(len(a), len(b))):
        show_field(f"source option {i}", a[i] if i < len(a) else None)
        show_field(f"translation option {i}", b[i] if i < len(b) else None)
    if isinstance((target or {}).get("editorial_note"), str):
        show_field("editorial note (not runtime)", target["editorial_note"])


def report_quiz_supplements(
    root: Path, drafts: Path, locale: str, module: str | None, quiz: str | None, prose: bool,
) -> int:
    source_slugs = {path.stem for path in root.glob("*.yaml")}
    candidates: dict[str, list[tuple[Path, str]]] = {}
    for path in drafts.glob(f"*.{locale}.yaml"):
        match = _QUIZ_FILE.fullmatch(path.name)
        if match and match[3] == locale:
            candidates.setdefault(match[1], []).append((path, match[2]))
    slugs = sorted(source_slugs | set(candidates))
    if module:
        slugs = [slug for slug in slugs if slug == module]
    if not slugs:
        print("No matching quiz supplement or source module files.")
        return 1
    print(f"Quiz editorial preview: source → {locale}; markers are not approval.")
    counts: Counter[str] = Counter()
    pending = 0
    issues = 0
    found = False
    for slug in slugs:
        source_path = root / f"{slug}.yaml"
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
        file_format = ""
        paths = candidates.get(slug, [])
        if len(paths) > 1:
            print(f"{slug}: WARNING: multiple quiz supplement conventions/files; no file selected")
            issues += 1
        elif paths:
            path, file_format = paths[0]
            supplement, error = read_task_supplement(path)
            if error:
                print(f"{slug}: WARNING: quiz supplement {error}")
                issues += 1
        rows, module_warnings = inspect_quiz_supplement(original, supplement, slug, locale, file_format)
        for warning in module_warnings:
            print(f"{slug}: WARNING: {warning}")
            issues += 1
        coverage = sum(target is not None for _, target, _, _ in rows)
        print(f"{slug}: quiz coverage {coverage}/{len(rows)}; missing {len(rows) - coverage}")
        for source, target, status, warnings in rows:
            counts[status] += 1
            issues += len(warnings)
            if status != "reviewed" or warnings or module_warnings:
                pending += 1
            if not quiz or source["id"] == quiz:
                found = True
                print(f"  {slug}/{source['id']}: {status}")
                if prose:
                    show_quiz_prose(source, target)
            for warning in warnings:
                print(f"    WARNING {slug}/{source['id']}: {warning}")
    if not found:
        print("No matching source quiz.")
        return 1
    print("Recorded quiz status counts:", ", ".join(f"{key}={count}" for key, count in sorted(counts.items())))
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
    parser.add_argument("--quizzes", action="store_true", help="inspect non-runtime quiz supplements")
    parser.add_argument("--quiz", help="exact authored quiz ID; also shows question and options")
    args = parser.parse_args()
    if not _LOCALE.fullmatch(args.locale) or args.locale == "uk":
        parser.error("choose a non-source locale tag")
    if args.module and not _SLUG.fullmatch(args.module):
        parser.error("module must be a canonical slug")
    modes = sum((bool(args.tasks or args.task), bool(args.quizzes or args.quiz), bool(args.lesson)))
    if modes > 1:
        parser.error("choose one of lesson, task or quiz preview")
    if args.quizzes or args.quiz:
        return report_quiz_supplements(
            MODULES, _TASK_SUPPLEMENTS, args.locale, args.module, args.quiz, args.show_prose or bool(args.quiz),
        )
    if args.tasks or args.task:
        return report_task_supplements(
            MODULES, _TASK_SUPPLEMENTS, args.locale, args.module, args.task, args.show_prose or bool(args.task),
        )
    return report(MODULES, args.locale, args.module, args.lesson, args.show_prose or bool(args.lesson))


if __name__ == "__main__":
    raise SystemExit(main())
