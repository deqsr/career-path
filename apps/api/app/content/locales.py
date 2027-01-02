"""Read reviewed curriculum prose without mutating the shared curriculum or learner state."""

import hashlib
import json
import re
from functools import lru_cache
from pathlib import Path

import yaml

MODULES = Path(__file__).with_name("modules")
SOURCE_LOCALE = "uk"
_LOCALE = re.compile(r"[a-z]{2,3}(?:-[a-z0-9]{2,8})?")
_MODULE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


class _UniqueKeyLoader(yaml.SafeLoader):
    """Reject ambiguous mappings rather than allowing a later review marker to win."""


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


@lru_cache(maxsize=32)
def _read(path: Path) -> dict:
    # Bundled content is immutable within a deployment. Restart on content updates.
    try:
        document = yaml.load(path.read_text(encoding="utf-8"), Loader=_UniqueKeyLoader)
    except (OSError, UnicodeError, ValueError, RecursionError, yaml.YAMLError):
        return {}
    return document if isinstance(document, dict) else {}


def lesson_source_sha256(row: dict) -> str | None:
    """Fingerprint the complete canonical source, including prose and exercise setup."""
    try:
        raw = json.dumps(row, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()
    except (TypeError, ValueError, UnicodeError, RecursionError):
        return None


def _canonical_equal(left: object, right: object) -> bool:
    """Match canonical JSON fields without treating booleans or floats as integers."""
    try:
        if type(left) is not type(right):
            return False
        if isinstance(left, dict):
            if any(type(key) is not str for key in left) or any(type(key) is not str for key in right):
                return False
            return left.keys() == right.keys() and all(
                _canonical_equal(value, right[key]) for key, value in left.items()
            )
        if isinstance(left, list):
            return len(left) == len(right) and all(
                _canonical_equal(a, b) for a, b in zip(left, right, strict=True)
            )
        if left is not None and type(left) not in (str, bool, int, float):
            return False
        return json.dumps(left, allow_nan=False) == json.dumps(right, allow_nan=False)
    except (TypeError, ValueError, RecursionError):
        return False


def localize_lesson(detail: dict, locale: str) -> dict:
    """Overlay reviewed titles, outcomes and step prose only; otherwise use the source."""
    source = {**detail, "lesson_text_locale": SOURCE_LOCALE}
    locale = locale.lower()
    module = detail["node_id"]
    if (
        locale == SOURCE_LOCALE
        or not _LOCALE.fullmatch(locale)
        or not isinstance(module, str)
        or not _MODULE.fullmatch(module)
    ):
        return source

    path = MODULES / locale / f"{module}.yaml"
    if not path.is_file():
        return source
    document = _read(path)
    lessons = document.get("lessons")
    if document.get("id") != module or not isinstance(lessons, list):
        return source
    candidates = [row for row in lessons if isinstance(row, dict) and row.get("id") == detail["id"]]
    if len(candidates) != 1 or candidates[0].get("translation_status") != "reviewed":
        return source

    lesson = candidates[0]
    # Equal step counts cannot establish correspondence when authored steps change.
    base = MODULES / f"{module}.yaml"
    if not base.is_file():
        return source
    canonical = _read(base)
    rows = canonical.get("lessons")
    if canonical.get("id") != module or not isinstance(rows, list):
        return source
    matches = [row for row in rows if isinstance(row, dict) and row.get("id") == detail["id"]]
    if len(matches) != 1:
        return source
    original_lesson = matches[0]
    fingerprint = lesson_source_sha256(original_lesson)
    if fingerprint is None or lesson.get("source_record_sha256") != fingerprint:
        return source
    original_steps = original_lesson.get("steps", [])
    if (not isinstance(original_steps, list)
            or original_lesson.get("title") != detail.get("title")
            or original_lesson.get("outcome", "") != detail.get("outcome", "")
            or ("content_markdown" in original_lesson
                and original_lesson["content_markdown"] != detail.get("content_markdown"))
            or not _canonical_equal(
                {k: v for k, v in original_lesson.items()
                 if k not in {"title", "outcome", "content_markdown", "steps", "translation_status", "source_record_sha256"}},
                {k: v for k, v in lesson.items()
                 if k not in {"title", "outcome", "content_markdown", "steps", "translation_status", "source_record_sha256"}},
            )):
        return source
    steps = lesson.get("steps", [])
    if (not isinstance(steps, list) or len(steps) != len(detail["steps"])
            or len(steps) != len(original_steps)):
        return source

    title, outcome = lesson.get("title"), lesson.get("outcome", "")
    if not isinstance(title, str) or not title.strip() or not isinstance(outcome, str):
        return source
    if detail.get("outcome") and not outcome.strip():
        return source

    localized_steps = []
    markdown = [f"# {title}", outcome]
    for original, authored, translated in zip(detail["steps"], original_steps, steps, strict=True):
        if (not isinstance(authored, dict) or not isinstance(translated, dict)
                or not _canonical_equal(
                    {k: v for k, v in authored.items() if k not in {"title", "content"}},
                    {k: v for k, v in translated.items() if k not in {"title", "content"}},
                )
                or any(not _canonical_equal(original.get(key), value) for key, value in {
                    "title": authored.get("title"), "content_markdown": authored.get("content", ""),
                    "code_example": authored.get("code_example"), "micro_task": authored.get("micro_task"),
                }.items())):
            return source
        heading, body = translated.get("title"), translated.get("content", "")
        if not isinstance(heading, str) or not heading.strip() or not isinstance(body, str):
            return source
        if original.get("content_markdown") and not body.strip():
            return source
        localized_steps.append({**original, "title": heading, "content_markdown": body})
        markdown.extend([f"## {heading}", body])
        if original.get("code_example"):
            markdown.append(f"```python\n{original['code_example'].strip()}\n```")

    # Standalone lessons may contain prose that cannot be reconstructed from steps.
    full_text = lesson.get("content_markdown")
    if full_text is not None and (not isinstance(full_text, str) or not full_text.strip()):
        return source
    if not steps and detail.get("content_markdown") and not full_text:
        return source
    return {
        **detail,
        "lesson_text_locale": locale,
        "title": title,
        "outcome": outcome,
        "steps": localized_steps,
        "content_markdown": full_text or "\n\n".join(part for part in markdown if part),
    }


def localize_module(detail: dict, locale: str) -> dict:
    """Overlay independently reviewed module title and summary, never progress or curriculum."""
    source = {**detail, "module_text_locale": SOURCE_LOCALE}
    locale = locale.lower()
    module = detail["id"]
    if (
        locale == SOURCE_LOCALE
        or not _LOCALE.fullmatch(locale)
        or not isinstance(module, str)
        or not _MODULE.fullmatch(module)
    ):
        return source

    path = MODULES / locale / f"{module}.yaml"
    if not path.is_file():
        return source
    document = _read(path)
    if (
        document.get("id") != module
        or document.get("module_translation_status") != "reviewed"
        or document.get("sequence") != detail["sequence"]
        or document.get("prerequisites") != detail["prerequisites"]
    ):
        return source

    title, summary = document.get("title"), document.get("summary")
    if not isinstance(title, str) or not title.strip() or not isinstance(summary, str):
        return source
    if detail.get("summary") and not summary.strip():
        return source
    return {**detail, "module_text_locale": locale, "title": title, "summary": summary}
