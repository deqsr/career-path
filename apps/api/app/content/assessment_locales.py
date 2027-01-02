"""Read only independently reviewed assessment display prose from bundled locale YAML.

Editorial supplements under docs/ are never runtime input. A reviewed row must
record the SHA-256 of the complete canonical YAML row (UTF-8, sorted JSON keys,
no whitespace, ensure_ascii=False). This binds every review to exact source.
"""

import hashlib
import json

from app.content import locales


def source_record_sha256(row: dict) -> str:
    payload = json.dumps(row, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _rows(document: dict, module: str, key: str) -> dict | None:
    rows = document.get(key)
    if document.get("id") != module or not isinstance(rows, list):
        return None
    result = {}
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("id"), str):
            return None
        if not row["id"] or row["id"] in result:
            return None
        result[row["id"]] = row
    return result


def _reviewed(module: str, row_id: str, locale: str, key: str, marker: str,
              prose: set[str]) -> tuple[dict, dict] | None:
    if (locale == locales.SOURCE_LOCALE or not locales._LOCALE.fullmatch(locale)
            or not isinstance(module, str) or not locales._MODULE.fullmatch(module)):
        return None
    base = locales.MODULES / f"{module}.yaml"
    target = locales.MODULES / locale / f"{module}.yaml"
    # Most locale requests are currently drafts. Do not parse or inspect the
    # canonical module until this specific row has passed its review marker.
    if not target.is_file():
        return None
    translated = _rows(locales._read(target), module, key)
    copy = translated.get(row_id) if translated is not None else None
    if copy is None or copy.get(marker) != "reviewed":
        return None
    if not base.is_file():
        return None
    original = _rows(locales._read(base), module, key)
    if original is None or list(original) != list(translated):
        return None
    source = original.get(row_id)
    if source is None:
        return None
    excluded = prose | {marker, "source_record_sha256"}
    try:
        if (source_record_sha256({k: v for k, v in source.items() if k not in excluded})
                != source_record_sha256({k: v for k, v in copy.items() if k not in excluded})):
            return None
        if copy.get("source_record_sha256") != source_record_sha256(source):
            return None
    except (TypeError, ValueError, UnicodeError):
        return None
    return source, copy


def _text(value) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _text_list(source, target) -> bool:
    return (isinstance(source, list) and isinstance(target, list)
            and len(source) == len(target) and all(_text(x) for x in target))


def localize_quiz_question(display: dict, question, locale: str) -> dict:
    """Translate prompt/options only. The answer/explanation never enter GET output."""
    result = {**display, "quiz_text_locale": locales.SOURCE_LOCALE}
    locale = locale.lower()
    pair = _reviewed(question.node_id, question.id, locale, "quizzes",
                     "quiz_translation_status", {"prompt", "options", "explanation"})
    if pair is None:
        return result
    source, target = pair
    if any(getattr(question, field) != source.get(field) for field in
           ("prompt", "options", "correct_index", "explanation")):
        return result
    if question.difficulty != source.get("difficulty", 1):
        return result
    if (not _text(target.get("prompt")) or not _text_list(source.get("options"), target.get("options"))
            or not _text(target.get("explanation"))
            or len(set(target["options"])) != len(target["options"])
            or any(option in source["options"] and option != source["options"][index]
                   for index, option in enumerate(target["options"]))):
        return result
    # The locale array has the exact source cardinality and answer index;
    # editorial review is responsible for semantic equivalence at each index.
    return {**result, "quiz_text_locale": locale, "prompt": target["prompt"],
            "options": list(target["options"])}


def _star(source, target) -> bool:
    if source is None:
        return target is None
    if isinstance(source, str):
        return _text(target)
    return (isinstance(source, dict) and isinstance(target, dict)
            and list(source) == list(target) and all(_text(v) for v in target.values()))


def localize_interview_question(display: dict, module: str, locale: str) -> dict:
    """Overlay coaching prose already exposed by interview GET; no practice or grading writes."""
    result = {**display, "interview_text_locale": locales.SOURCE_LOCALE}
    locale = locale.lower()
    fields = {"question", "model_answer", "key_points", "red_flags", "star_example"}
    pair = _reviewed(module, display["id"], locale, "interview_questions",
                     "interview_translation_status", fields)
    if pair is None:
        return result
    source, target = pair
    difficulty = source.get("difficulty", 1)
    expected = {
        "category": source.get("category", "general"),
        "difficulty": difficulty,
        "grade": source.get("grade") or ("Junior" if difficulty <= 1 else "Strong Junior"),
        "company_type": source.get("company_type") or "Fintech / Product SaaS",
        "question": source.get("question"),
        "model_answer": source.get("model_answer"),
        "key_points": source.get("key_points") or [],
        "red_flags": source.get("red_flags") or [],
        "star_example": source.get("star_example"),
    }
    if any(display.get(k) != v for k, v in expected.items()):
        return result
    if (not _text(target.get("question")) or not _text(target.get("model_answer"))
            or not _text_list(expected["key_points"], target.get("key_points", []))
            or not _text_list(expected["red_flags"], target.get("red_flags", []))
            or not _star(expected["star_example"], target.get("star_example"))):
        return result
    return {**result, "interview_text_locale": locale,
            **{key: target.get(key, expected[key]) for key in fields}}
