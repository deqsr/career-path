"""Read-only human review preview for bundled lesson translations.

Run with the API environment's PyYAML installed:
    python scripts/review_translation_preview.py
    python scripts/review_translation_preview.py --module python-core --lesson lesson-python-core-1
    python scripts/review_translation_preview.py --module python-core --show-prose
    python scripts/review_translation_preview.py --review-batch 5 --show-prose
    python scripts/review_translation_preview.py --review-batch 5 --after ai-backend/lesson-ai-5 --show-prose
    python scripts/review_translation_preview.py --module python-core --lesson lesson-python-core-1 --expect-review-receipt <sha256>

    python scripts/review_translation_preview.py --tasks --module python-core
    python scripts/review_translation_preview.py --tasks --task py-task-calculator

    python scripts/review_translation_preview.py --quizzes --module python-core
    python scripts/review_translation_preview.py --quiz quiz-algo-1

    python scripts/review_translation_preview.py --interviews --module ai-backend
    python scripts/review_translation_preview.py --interview iq-ai-1

    python scripts/review_translation_preview.py --metadata --module python-core --show-prose

Reports markers, not editorial approval. With --show-prose, the current canonical
source_record_sha256 is displayed for the human reviewer to record after review.
A reviewed lesson without that exact fingerprint is not runtime-eligible.
The separate review receipt also binds the exact candidate record to the source;
it is editorial comparison only, not approval or a runtime eligibility field.
Never writes drafts, status, or runtime data.
"""

import argparse
import hashlib
import json
import re
import shlex
from collections import Counter
from pathlib import Path
from typing import Any

import yaml

MODULES = Path(__file__).resolve().parents[1] / "apps/api/app/content/modules"

_SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
_LOCALE = re.compile(r"[a-z]{2,3}(?:-[a-z0-9]{2,8})?")
_PROSE = {"title", "outcome", "content_markdown", "steps", "translation_status", "source_record_sha256"}
_STEP_PROSE = {"title", "content"}


def lesson_shape(module: dict) -> list[tuple[str, int]]:
    return [(lesson["id"], len(lesson.get("steps", []))) for lesson in module.get("lessons", [])]


def read_module(path: Path) -> tuple[dict | None, str | None]:
    try:
        document = yaml.load(path.read_text(encoding="utf-8"), Loader=_UniqueKeyLoader)
    except (OSError, UnicodeError, ValueError, RecursionError, yaml.YAMLError):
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


def lesson_source_sha256(source: dict) -> str | None:
    try:
        raw = _record_json(source)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest() if raw is not None else None
    except (UnicodeError, RecursionError):
        return None


def lesson_review_receipt(locale: str, module: str, source: dict, target: dict | None) -> str | None:
    """Bind reviewed content, not the act of approving it, to its canonical identity."""
    if target is None:
        return None
    return lesson_source_sha256({
        "schema": "lesson-translation-review-v1",
        "locale": locale,
        "module": module,
        "source": source,
        "candidate": fields_except(target, {"translation_status", "source_record_sha256"}),
    })


_FIELD_PATH_LIMIT = 8
_FIELD_DEPTH_LIMIT = 16
_FIELD_NODE_LIMIT = 10_000


def _field_segment(key: str) -> str:
    if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_-]{0,63}", key):
        return "." + key
    # Diagnostics contain paths, never field values; escape unusual mapping keys
    # rather than inserting terminal controls from authored YAML.
    encoded = json.dumps(key, ensure_ascii=True)
    return "[" + (encoded if len(encoded) <= 96 else encoded[:96] + "…") + "]"


def canonical_field_differences(source: Any, target: Any, root: str) -> list[str]:
    """Bounded type-sensitive paths for canonical (non-prose) YAML fields.

    Python's ordinary equality considers True == 1 == 1.0, which can hide a
    changed exercise or metadata type. Compare canonical JSON scalar records
    and traverse lists/mappings without printing their values.
    """
    differences: list[str] = []
    visited = 0

    def add(path: str, reason: str) -> None:
        if len(differences) < _FIELD_PATH_LIMIT:
            differences.append(f"{path} ({reason})")

    def visit(left: Any, right: Any, path: str, depth: int) -> None:
        nonlocal visited
        if len(differences) >= _FIELD_PATH_LIMIT:
            return
        visited += 1
        if visited > _FIELD_NODE_LIMIT or depth > _FIELD_DEPTH_LIMIT:
            add(path, "comparison bound exceeded; inspect source manually")
            return
        if type(left) is not type(right):
            add(path, f"type differs: {type(left).__name__} → {type(right).__name__}")
        elif isinstance(left, dict):
            if max(len(left), len(right)) > _FIELD_NODE_LIMIT:
                add(path, "mapping comparison bound exceeded")
                return
            if any(type(key) is not str for key in left) or any(type(key) is not str for key in right):
                add(path, "non-string mapping key")
                return
            for key in sorted(left.keys() | right.keys()):
                if len(differences) >= _FIELD_PATH_LIMIT:
                    break
                field = path + _field_segment(key)
                if key not in right:
                    add(field, "missing in translation")
                elif key not in left:
                    add(field, "unexpected in translation")
                else:
                    visit(left[key], right[key], field, depth + 1)
        elif isinstance(left, list):
            if max(len(left), len(right)) > _FIELD_NODE_LIMIT:
                add(path, "list comparison bound exceeded")
                return
            if len(left) != len(right):
                add(path, "list length differs")
            for index, (a, b) in enumerate(zip(left, right, strict=False)):
                if len(differences) >= _FIELD_PATH_LIMIT:
                    break
                visit(a, b, f"{path}[{index}]", depth + 1)
        else:
            original, translated = _record_json(left), _record_json(right)
            if original is None or translated is None:
                add(path, "non-canonical JSON value")
            elif original != translated:
                add(path, "value differs")

    visit(source, target, root, 0)
    if len(differences) == _FIELD_PATH_LIMIT:
        differences.append(f"showing at most {_FIELD_PATH_LIMIT} paths; further mismatches may exist")
    return differences


def lesson_warnings(source: dict, target: dict) -> list[str]:
    warnings = []
    if target.get("translation_status") == "reviewed" or "source_record_sha256" in target:
        fingerprint = lesson_source_sha256(source)
        if fingerprint is None or target.get("source_record_sha256") != fingerprint:
            warnings.append("source_record_sha256 missing or stale; human source re-review required")
    lesson_differences = canonical_field_differences(fields_except(source, _PROSE), fields_except(target, _PROSE), "lesson")
    if lesson_differences:
        warnings.append("non-prose lesson fields differ (canonical metadata/exercises must be reviewed): " + "; ".join(lesson_differences))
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
    for position, (original, translated) in enumerate(zip(original_steps, translated_steps, strict=False), 1):
        if not isinstance(original, dict) or not isinstance(translated, dict):
            warnings.append(f"step {position}: source and translation must be mappings")
            continue
        if original.get("id") != translated.get("id"):
            warnings.append(f"step {position}: authored ID differs")
        step_differences = canonical_field_differences(
            fields_except(original, _STEP_PROSE), fields_except(translated, _STEP_PROSE), f"step[{position}]"
        )
        if step_differences:
            warnings.append(f"step {position}: canonical non-prose fields differ: " + "; ".join(step_differences))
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


def show_lesson_review_context(
    locale: str, module: str, source: dict, target: dict | None, eligible: bool,
) -> str | None:
    print(f"    Current source_record_sha256: {lesson_source_sha256(source) or '<unavailable>'} (not approval)")
    receipt = lesson_review_receipt(locale, module, source, target) if eligible else None
    print(f"    Review receipt: {receipt or '<unavailable>'} (content comparison only, not approval)")
    show_prose(source, target)
    return receipt


def report(
    root: Path, locale: str, module: str | None, lesson: str | None, prose: bool,
    *, review_batch: int | None = None, after: str | None = None,
    expect_review_receipt: str | None = None,
) -> int:
    if expect_review_receipt is not None and (
        not module or not lesson or review_batch is not None or after is not None
        or not re.fullmatch(r"[0-9a-f]{64}", expect_review_receipt)
    ):
        print("Expected review receipt requires one exact module/lesson and a SHA-256 digest.")
        return 1
    if (review_batch is not None and not 1 <= review_batch <= 20) or (after is not None and review_batch is None):
        print("Invalid review batch bounds or cursor without a batch.")
        return 1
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
    # Batch mode validates every matching source lesson while selecting only
    # records requiring human review or structural re-check for prose display.
    batch_candidates = []
    cursor_found = after is None
    receipt_matched = False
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
            requires_review = status != "reviewed" or bool(warnings or module_warnings)
            receipt_eligible = status in ("draft", "reviewed") and not (warnings or module_warnings)
            record_key = f"{slug}/{a['id']}"
            if requires_review:
                pending.append((slug, a["id"], status, bool(warnings or module_warnings)))
            if review_batch is not None:
                # A cursor identifies a canonical record, even if its marker
                # changed to reviewed since the prior batch. Never use a moving
                # offset into the pending-only list.
                if cursor_found and requires_review:
                    batch_candidates.append((record_key, slug, a, b, status, marker, receipt_eligible))
                if record_key == after:
                    cursor_found = True
                for warning in warnings:
                    print(f"    WARNING {record_key}: {warning}")
                    issues += 1
                continue
            print(f"  {record_key}: {status} (recorded marker: {marker})")
            for warning in warnings:
                print(f"    WARNING: {warning}")
                issues += 1
            if prose or expect_review_receipt is not None:
                receipt = show_lesson_review_context(locale, slug, a, b, receipt_eligible)
                if expect_review_receipt is not None:
                    receipt_matched = receipt == expect_review_receipt
    if not counts:
        print("No matching source lessons.")
        return 1
    print("\nRecorded status counts:", ", ".join(f"{key}={count}" for key, count in sorted(counts.items())))
    print(f"Pending human review or structural re-check ({len(pending)}):")
    if review_batch is None:
        for slug, lesson_id, status, structural in pending:
            suffix = ", structural re-check" if structural else ""
            print(f"  {slug}/{lesson_id}: {status}{suffix}")
    elif not cursor_found:
        print("No matching batch cursor in the current canonical source scope. Restart without --after.")
    else:
        batch = batch_candidates[:review_batch]
        print(f"Review batch: {len(batch)} of {len(batch_candidates)} pending records after the cursor; all matching lessons checked.")
        for record_key, slug, source, target, status, marker, eligible in batch:
            print(f"  {record_key}: {status} (recorded marker: {marker})")
            if prose:
                show_lesson_review_context(locale, slug, source, target, eligible)
        if len(batch_candidates) > len(batch):
            print(f"Next batch cursor: --after {shlex.quote(batch[-1][0])}")
        else:
            print("No more pending records after this batch. Markers are not approval.")
    if expect_review_receipt is not None:
        if receipt_matched and not issues:
            print("Review receipt matched: the same source and candidate records, not editorial approval.")
        else:
            print("Review receipt did not match or is unavailable. Re-check the current records before approval.")
    print(f"Structural warnings: {issues}. No files changed; no translation promoted.")
    return 1 if issues or (review_batch is not None and not cursor_found) or (
        expect_review_receipt is not None and not receipt_matched
    ) else 0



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



_INTERVIEW_FILE = re.compile(
    r"([a-z0-9]+(?:-[a-z0-9]+)*)-(interviews|interview-display|interview-bank)\.([a-z]{2,3}(?:-[a-z0-9]{2,8})?)\.yaml"
)
_INTERVIEW_ROOT = {"source_commit", "source_locale", "target_locale"}
_INTERVIEW_TOP = _INTERVIEW_ROOT | {"module_id", "interview_questions"}
_INTERVIEW_PROSE = {"question", "model_answer", "key_points", "red_flags", "star_example"}
_INTERVIEW_METADATA = {"category", "difficulty", "grade", "company_type", "lesson_id"}
_INTERVIEW_SOURCE = {"id"} | _INTERVIEW_PROSE | _INTERVIEW_METADATA
_INTERVIEW_COMMON = {"id", "interview_translation_status"} | _INTERVIEW_PROSE


def _record_json(value: Any) -> str | None:
    try:
        return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    except (TypeError, ValueError):
        return None


def _same_record(a: Any, b: Any) -> bool:
    left, right = _record_json(a), _record_json(b)
    return left is not None and left == right


def _identified_interviews(document: dict, label: str) -> tuple[list[dict], list[str]]:
    rows = document.get("interview_questions")
    if not isinstance(rows, list):
        return [], [f"{label}: interview_questions must be a list"]
    if any(not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"] for row in rows):
        return [], [f"{label}: interview question is missing a valid ID or mapping"]
    return rows, []


def _valid_text(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _star_shape_matches(source: Any, target: Any) -> bool:
    if source is None:
        return target is None
    if isinstance(source, str):
        return isinstance(target, str) and (not source.strip() or bool(target.strip()))
    if isinstance(source, dict):
        return (
            isinstance(target, dict) and list(source) == list(target)
            and all(isinstance(source[key], str) and isinstance(target[key], str)
                    and (not source[key].strip() or bool(target[key].strip())) for key in source)
        )
    return False


def _interview_source_problems(source: dict, target: dict, adapter: str, position: int) -> list[str]:
    problems = []
    base = _INTERVIEW_COMMON | {"source_interview_position"}
    if set(source) - _INTERVIEW_SOURCE:
        problems.append("source contains unsupported interview fields; extend adapter explicitly")
    if adapter == "full-record":
        expected = base | {"source_record"}
        if not _same_record(source, target.get("source_record")):
            problems.append("full canonical source record differs")
    elif adapter == "digest":
        expected = _INTERVIEW_COMMON | {
            "source_question_position", "source_record_sha256", "source_question",
            "source_key_points", "source_red_flags", "source_star_example",
        } | ({"category", "difficulty", "grade", "company_type"} & set(source))
        raw = _record_json(source)
        digest = hashlib.sha256(raw.encode("utf-8")).hexdigest() if raw is not None else None
        if target.get("source_record_sha256") != digest or digest is None:
            problems.append("canonical source record SHA-256 differs")
        for key in ("category", "difficulty", "grade", "company_type"):
            if not _same_record(source.get(key), target.get(key)):
                problems.append(f"canonical {key} differs")
        if source.get("lesson_id") is not None:
            problems.append("source lesson ID requires explicit metadata adapter")
        for key in ("question", "key_points", "red_flags", "star_example"):
            if not _same_record(source.get(key), target.get(f"source_{key}")):
                problems.append(f"recorded source {key} differs")
    elif adapter == "explicit":
        # This observed format records exactly the authored fields, including
        # presence/absence, without filling in a database default.
        expected = base | {f"source_{key}" for key in source if key != "id"}
        for key in source:
            if key != "id" and not _same_record(source[key], target.get(f"source_{key}")):
                problems.append(f"recorded source {key} differs")
    elif adapter == "grouped":
        expected = base | {f"source_{key}" for key in _INTERVIEW_PROSE | _INTERVIEW_METADATA} | {
            "category_display", "company_type_display", "star_example_kind",
        }
        if "editorial_note" in target:
            expected |= {"editorial_note"}
            if not _valid_text(target["editorial_note"]):
                problems.append("invalid editorial note")
        for key in _INTERVIEW_PROSE | _INTERVIEW_METADATA:
            if not _same_record(source.get(key), target.get(f"source_{key}")):
                problems.append(f"recorded source {key} differs")
        for key in ("category", "company_type"):
            display = target.get(f"{key}_display")
            if (source.get(key) is None and display is not None) or (
                source.get(key) is not None and not _valid_text(display)
            ):
                problems.append(f"invalid {key} display metadata")
        expected_kind = "illustrative_source_scenario" if source.get("star_example") is not None else None
        if target.get("star_example_kind") != expected_kind:
            problems.append("STAR kind must reflect illustrative source only")
    else:
        return ["unknown interview adapter"]
    original_star = source.get("star_example")
    recorded_star = (
        target["source_record"].get("star_example")
        if adapter == "full-record" and isinstance(target.get("source_record"), dict)
        else target.get("source_star_example")
    )
    if isinstance(original_star, dict) and (
        not isinstance(recorded_star, dict) or list(recorded_star) != list(original_star)
    ):
        problems.append("recorded source STAR field order differs")
    if set(target) != expected:
        problems.append("interview row has missing or unexpected fields; no runtime/scoring fields allowed")
    pos_key = "source_question_position" if adapter == "digest" else "source_interview_position"
    if type(target.get(pos_key)) is not int or target[pos_key] != position:
        problems.append("source interview position differs")
    return problems


def inspect_interview_supplement(
    original: dict, supplement: dict | None, slug: str, locale: str, adapter: str,
) -> tuple[list[tuple[dict, dict | None, str, list[str]]], list[str]]:
    source_rows, warnings = _identified_interviews(original, "source")
    if original.get("id") != slug:
        warnings.append("source module ID differs from filename")
    if len({row["id"] for row in source_rows}) != len(source_rows):
        return [], warnings + ["source: duplicate interview IDs"]
    if supplement is None:
        return [(row, None, "missing-translation", []) for row in source_rows], warnings
    expected_top = _INTERVIEW_TOP | ({"source_path"} if adapter == "digest" else set())
    if set(supplement) != expected_top:
        warnings.append("interview supplement has missing or unexpected top-level fields")
    if supplement.get("module_id") != slug:
        warnings.append("interview supplement module ID differs")
    if supplement.get("source_locale") != "uk" or supplement.get("target_locale") != locale:
        warnings.append("interview supplement locale identity differs")
    revision = supplement.get("source_commit")
    if not isinstance(revision, str) or not re.fullmatch(r"[0-9a-f]{40}", revision):
        warnings.append("source_commit must be a recorded 40-character Git SHA")
    if adapter == "digest" and supplement.get("source_path") != f"apps/api/app/content/modules/{slug}.yaml":
        warnings.append("recorded source path differs (never followed)")
    target_rows, errors = _identified_interviews(supplement, "supplement")
    warnings.extend(errors)
    counts = Counter(row["id"] for row in target_rows)
    if any(value > 1 for value in counts.values()):
        warnings.append("supplement: duplicate interview IDs")
    source_ids = [row["id"] for row in source_rows]
    target_ids = [row["id"] for row in target_rows]
    if set(target_ids) - set(source_ids):
        warnings.append("supplement includes unknown interview IDs; current source may differ")
    if target_ids != [item_id for item_id in source_ids if item_id in counts]:
        warnings.append("supplement interview IDs or source order differ")
    target_by_id = {row["id"]: row for row in target_rows if counts[row["id"]] == 1}
    result = []
    for position, source in enumerate(source_rows, 1):
        target = target_by_id.get(source["id"])
        if target is None:
            result.append((source, None, "missing-translation", []))
            continue
        problems = _interview_source_problems(source, target, adapter, position)
        for key in ("question", "model_answer"):
            if not _valid_text(source.get(key)) or not _valid_text(target.get(key)):
                problems.append(f"missing or invalid {key}")
        for key in ("key_points", "red_flags"):
            a, b = source.get(key), target.get(key)
            if (
                not isinstance(a, list) or not isinstance(b, list) or len(a) != len(b)
                or not all(_valid_text(item) for item in a + b)
            ):
                problems.append(f"{key} cardinality or text differs from source shape")
            elif any(item != a[index] and a.count(item) == 1 for index, item in enumerate(b)):
                problems.append(f"source-identical {key} entry moved to another position")
        if not _star_shape_matches(source.get("star_example"), target.get("star_example")):
            problems.append("STAR example shape or ordered fields differ")
        marker = target.get("interview_translation_status")
        status = "draft" if marker == "draft" else "missing-status" if marker is None else "invalid-status"
        if status != "draft":
            problems.append("interview supplement is draft-only")
        result.append((source, target, status, problems))
    return result, warnings


def _interview_candidates(drafts: Path, locale: str) -> tuple[dict, list[str]]:
    candidates: dict[str, list[tuple[dict, str]]] = {}
    warnings = []
    for path in sorted(drafts.glob(f"*.{locale}.yaml")):
        match = _INTERVIEW_FILE.fullmatch(path.name)
        if not match or match[3] != locale:
            continue
        slug, file_format = match[1], match[2]
        data, error = read_task_supplement(path)
        if error or data is None:
            warnings.append(f"{path.name}: malformed interview supplement")
            continue
        if file_format == "interview-bank":
            if set(data) != _INTERVIEW_ROOT | {"modules"} or not isinstance(data.get("modules"), list):
                warnings.append(f"{path.name}: invalid grouped interview convention")
                continue
            groups = data["modules"]
            if any(
                not isinstance(group, dict) or set(group) != {"module_id", "interview_questions"}
                or not isinstance(group.get("module_id"), str) or not _SLUG.fullmatch(group["module_id"])
                for group in groups
            ):
                warnings.append(f"{path.name}: invalid grouped module fields")
                continue
            module_ids = [group["module_id"] for group in groups]
            if len(set(module_ids)) != len(module_ids) or "-".join(module_ids) != slug:
                warnings.append(f"{path.name}: duplicate or filename-mismatched grouped modules")
                continue
            for group in groups:
                normalized = {key: data[key] for key in _INTERVIEW_ROOT}
                normalized.update(group)
                candidates.setdefault(group["module_id"], []).append((normalized, "grouped"))
        else:
            adapter = "explicit" if file_format == "interview-display" else (
                "digest" if "source_path" in data else "full-record"
            )
            candidates.setdefault(slug, []).append((data, adapter))
    return candidates, warnings


def show_interview_prose(source: dict, target: dict | None) -> None:
    for key in ("question", "model_answer"):
        show_field(f"source {key}", source.get(key))
        show_field(f"translation {key}", (target or {}).get(key))
    for key in ("key_points", "red_flags"):
        a, b = source.get(key), (target or {}).get(key)
        a = a if isinstance(a, list) else []
        b = b if isinstance(b, list) else []
        for index in range(max(len(a), len(b))):
            show_field(f"source {key} {index + 1}", a[index] if index < len(a) else None)
            show_field(f"translation {key} {index + 1}", b[index] if index < len(b) else None)
    print("    STAR (illustrative source example, not learner evidence):")
    for label, example in (("source", source.get("star_example")), ("translation", (target or {}).get("star_example"))):
        if isinstance(example, dict):
            canonical = source.get("star_example")
            for key in canonical if isinstance(canonical, dict) else []:
                show_field(f"{label} STAR {key}", example.get(key))
        elif example is not None:
            show_field(f"{label} STAR", example)
    if isinstance((target or {}).get("editorial_note"), str):
        show_field("editorial note (not runtime)", target["editorial_note"])


def report_interview_supplements(
    root: Path, drafts: Path, locale: str, module: str | None, interview: str | None, prose: bool,
) -> int:
    source_slugs = {path.stem for path in root.glob("*.yaml")}
    candidates, file_warnings = _interview_candidates(drafts, locale)
    slugs = sorted(source_slugs | set(candidates))
    if module:
        slugs = [slug for slug in slugs if slug == module]
    if not slugs:
        print("No matching interview supplement or source module files.")
        return 1
    print(f"Interview editorial preview: source → {locale}; drafts are not approval or learner evidence.")
    counts: Counter[str] = Counter()
    issues = len(file_warnings)
    for warning in file_warnings:
        print(f"WARNING: {warning}")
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
        adapter = ""
        options = candidates.get(slug, [])
        if len(options) > 1:
            print(f"{slug}: WARNING: multiple interview supplements; no file selected")
            issues += 1
        elif options:
            supplement, adapter = options[0]
        rows, module_warnings = inspect_interview_supplement(original, supplement, slug, locale, adapter)
        for warning in module_warnings:
            print(f"{slug}: WARNING: {warning}")
            issues += 1
        coverage = sum(target is not None for _, target, _, _ in rows)
        print(f"{slug}: interview coverage {coverage}/{len(rows)}; missing {len(rows) - coverage}")
        for source, target, status, warnings in rows:
            counts[status] += 1
            issues += len(warnings)
            if not interview or source["id"] == interview:
                found = True
                print(f"  {slug}/{source['id']}: {status}")
                if prose:
                    show_interview_prose(source, target)
            for warning in warnings:
                print(f"    WARNING {slug}/{source['id']}: {warning}")
    if not found:
        print("No matching source interview question.")
        return 1
    print("Recorded interview status counts:", ", ".join(f"{key}={count}" for key, count in sorted(counts.items())))
    print(f"Pending human review or structural re-check: {sum(counts.values())}")
    print(f"Structural warnings: {issues}. No files changed; no translation promoted.")
    return 1 if issues else 0


_METADATA_TOP = {"source_commit", "source_locale", "target_locale", "modules"}
_METADATA_ROW = {
    "id", "sequence", "prerequisites", "source_title", "source_summary", "title",
    "summary", "module_translation_status",
}


def inspect_module_metadata(
    sources: dict[str, dict], supplement: dict, locale: str,
) -> tuple[list[tuple[dict, dict | None, str, list[str]]], list[str]]:
    """Check the complete non-runtime metadata draft against current canonical modules."""
    warnings = []
    if set(supplement) != _METADATA_TOP:
        warnings.append("supplement has missing or unexpected top-level fields")
    if supplement.get("source_locale") != "uk" or supplement.get("target_locale") != locale:
        warnings.append("supplement locale identity differs")
    revision = supplement.get("source_commit")
    if not isinstance(revision, str) or not re.fullmatch(r"[0-9a-f]{40}", revision):
        warnings.append("source_commit must be a recorded 40-character Git SHA")
    valid_sources = []
    for slug, source in sources.items():
        if not _SLUG.fullmatch(slug) or source.get("id") != slug:
            warnings.append(f"{slug}: source module ID differs from filename")
            continue
        sequence = source.get("sequence")
        if type(sequence) is not int or sequence < 1:
            warnings.append(f"{slug}: source sequence must be a positive integer")
            continue
        valid_sources.append(source)
    source_rows = sorted(valid_sources, key=lambda row: row["sequence"])
    if not source_rows:
        warnings.append("no canonical source modules")
    if len({row["sequence"] for row in source_rows}) != len(source_rows):
        warnings.append("source: duplicate module sequence")
    source_ids = [row["id"] for row in source_rows]

    target_rows = supplement.get("modules")
    if not isinstance(target_rows, list) or any(
        not isinstance(row, dict) or not isinstance(row.get("id"), str)
        or not _SLUG.fullmatch(row["id"]) for row in target_rows
    ):
        warnings.append("supplement modules must be mappings with valid IDs")
        target_rows = []
    target_ids = [row["id"] for row in target_rows]
    counts = Counter(target_ids)
    if any(count > 1 for count in counts.values()):
        warnings.append("supplement: duplicate module IDs")
    if set(target_ids) - set(source_ids):
        warnings.append("supplement includes unknown module IDs")
    if set(source_ids) - set(target_ids):
        warnings.append("supplement is missing current source modules")
    if target_ids != source_ids:
        warnings.append("supplement module IDs or source order differ")
    by_id = {row["id"]: row for row in target_rows if counts[row["id"]] == 1}

    result = []
    for source in source_rows:
        target = by_id.get(source["id"])
        problems = []
        prerequisite_ids = source.get("prerequisites")
        if not isinstance(prerequisite_ids, list) or any(
            not isinstance(value, str) or value not in sources or value == source["id"]
            for value in prerequisite_ids
        ) or len(set(prerequisite_ids or [])) != len(prerequisite_ids or []):
            problems.append("source prerequisites must be distinct canonical module IDs")
        if target is None:
            result.append((source, None, "missing-translation", problems))
            continue
        if set(target) != _METADATA_ROW:
            problems.append("module row has missing or unexpected fields; only metadata-review fields are allowed")
        if type(target.get("sequence")) is not int or target["sequence"] != source["sequence"]:
            problems.append("recorded source sequence differs")
        if not _same_record(target.get("prerequisites"), prerequisite_ids):
            problems.append("recorded source prerequisites differ")
        for field in ("title", "summary"):
            value = source.get(field)
            if not _valid_text(value) or target.get(f"source_{field}") != value:
                problems.append(f"recorded source {field} differs")
            proposed = target.get(field)
            if not _valid_text(proposed):
                problems.append(f"missing or invalid translated {field}")
            elif locale == "en" and not re.search(r"[A-Za-z]", proposed):
                problems.append(f"translated {field} has no English-letter signal")
        marker = target.get("module_translation_status")
        status = "draft" if marker == "draft" else "invalid-status"
        if status != "draft":
            problems.append("non-runtime module_metadata supplement must remain draft")
        result.append((source, target, status, problems))
    return result, warnings


def report_module_metadata(
    root: Path, drafts: Path, locale: str, module: str | None, prose: bool,
) -> int:
    sources = {}
    issues = 0
    for source_path in sorted(root.glob("*.yaml")):
        source, error = read_module(source_path)
        if error or source is None:
            print(f"{source_path.stem}: WARNING: source {error}")
            issues += 1
        else:
            sources[source_path.stem] = source
    supplement, error = read_module(drafts / f"module-metadata.{locale}.yaml")
    if error or supplement is None:
        print(f"Module metadata: WARNING: supplement {error}")
        return 1
    rows, warnings = inspect_module_metadata(sources, supplement, locale)
    print(f"Module metadata editorial preview: source → {locale}; drafts only, not runtime translation.")
    for warning in warnings:
        print(f"WARNING: {warning}")
    issues += len(warnings)
    counts: Counter[str] = Counter()
    found = False
    for source, target, status, problems in rows:
        slug = source["id"]
        counts[status] += 1
        issues += len(problems)
        # Always validate the complete supplement; the filter limits displayed prose only.
        if module is None or slug == module:
            found = True
            print(f"  {slug}: {status}; sequence {source['sequence']}")
            if prose:
                for field in ("title", "summary"):
                    show_field(f"source {field}", source.get(field))
                    show_field(f"translation {field}", (target or {}).get(field))
        for problem in problems:
            print(f"    WARNING {slug}: {problem}")
    if not found:
        print("No matching source module.")
        issues += 1
    print("Recorded module status counts:", ", ".join(f"{key}={count}" for key, count in sorted(counts.items())))
    print(f"Pending human review: {len(rows)}. Structural warnings: {issues}. No files changed; no translation promoted.")
    return 1 if issues else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--locale", default="en", help="bundled translation locale (default en)")
    parser.add_argument("--module", help="canonical module ID")
    parser.add_argument("--lesson", help="exact authored lesson ID; also shows prose")
    parser.add_argument("--show-prose", action="store_true", help="show source and translated prose")
    parser.add_argument("--review-batch", type=int, help="bundled lessons only: show up to 20 pending records, without hiding warnings")
    parser.add_argument("--after", help="resume a lesson review batch after the exact module/lesson cursor")
    parser.add_argument("--expect-review-receipt", help="check the exact source and translation seen by a human reviewer")
    parser.add_argument("--tasks", action="store_true", help="inspect non-runtime task statement supplements")
    parser.add_argument("--task", help="exact authored task ID; also shows statement prose")
    parser.add_argument("--quizzes", action="store_true", help="inspect non-runtime quiz supplements")
    parser.add_argument("--quiz", help="exact authored quiz ID; also shows question and options")
    parser.add_argument("--interviews", action="store_true", help="inspect draft-only interview supplements")
    parser.add_argument("--interview", help="exact authored interview ID; also shows coaching prose")
    parser.add_argument("--metadata", action="store_true", help="inspect draft-only module title/summary metadata")
    args = parser.parse_args()
    if not _LOCALE.fullmatch(args.locale) or args.locale == "uk":
        parser.error("choose a non-source locale tag")
    if args.module and not _SLUG.fullmatch(args.module):
        parser.error("module must be a canonical slug")
    modes = sum((bool(args.tasks or args.task), bool(args.quizzes or args.quiz),
                 bool(args.interviews or args.interview), bool(args.lesson), args.metadata))
    if modes > 1:
        parser.error("choose one of lesson, task, quiz, interview or metadata preview")
    if args.after is not None and args.review_batch is None:
        parser.error("--after requires --review-batch")
    if args.review_batch is not None:
        if not 1 <= args.review_batch <= 20:
            parser.error("--review-batch requires 1–20 records")
        if modes:
            parser.error("--review-batch is for bundled lessons; do not combine it with an exact lesson or supplement mode")
    if args.expect_review_receipt is not None:
        if not args.module or not args.lesson or modes != 1 or args.review_batch is not None:
            parser.error("--expect-review-receipt requires one exact --module and --lesson")
        if not re.fullmatch(r"[0-9a-f]{64}", args.expect_review_receipt):
            parser.error("--expect-review-receipt requires a lowercase SHA-256 digest")
    if args.metadata:
        return report_module_metadata(MODULES, _TASK_SUPPLEMENTS, args.locale, args.module, args.show_prose)
    if args.interviews or args.interview:
        return report_interview_supplements(
            MODULES, _TASK_SUPPLEMENTS, args.locale, args.module, args.interview,
            args.show_prose or bool(args.interview),
        )
    if args.quizzes or args.quiz:
        return report_quiz_supplements(
            MODULES, _TASK_SUPPLEMENTS, args.locale, args.module, args.quiz, args.show_prose or bool(args.quiz),
        )
    if args.tasks or args.task:
        return report_task_supplements(
            MODULES, _TASK_SUPPLEMENTS, args.locale, args.module, args.task, args.show_prose or bool(args.task),
        )
    return report(MODULES, args.locale, args.module, args.lesson, args.show_prose or bool(args.lesson),
                  review_batch=args.review_batch, after=args.after,
                  expect_review_receipt=args.expect_review_receipt)


if __name__ == "__main__":
    raise SystemExit(main())
