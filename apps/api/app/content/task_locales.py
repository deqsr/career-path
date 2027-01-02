"""Read independently reviewed task statement prose; never change grading or learner data."""

from app.content import locales


def _task_rows(document: dict, module: str) -> dict | None:
    rows = document.get("tasks")
    if document.get("id") != module or not isinstance(rows, list):
        return None
    by_id = {}
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("id"), str):
            return None
        if not row["id"] or row["id"] in by_id:
            return None
        by_id[row["id"]] = row
    return by_id


def _canonical_fields(row: dict) -> dict:
    return {
        key: value for key, value in row.items()
        if key not in {"title", "brief", "task_translation_status"}
    }


def _matches_source_detail(row: dict, detail: dict) -> bool:
    # Refuse stale authored prose or grading/setup data in a deployment whose
    # database has not yet synced the current curriculum. These defaults match
    # seed.py and the existing GET response, not values from the translation.
    expected = {
        "title": row.get("title"),
        "brief": row.get("brief"),
        "task_kind": row.get("task_kind", "code"),
        "estimated_minutes": row.get("estimated_minutes", 30),
        "acceptance_criteria": row.get("acceptance_criteria", []),
        "starter_code": row.get("starter_code") or "",
        "prerequisites": row.get("prerequisites", []),
        "solution_code": row.get("solution_code"),
        "solution_explanation": row.get("solution_explanation"),
        "bonus_xp": row.get("bonus_xp", 50) or 50,
        "decomposition_steps": row.get("decomposition_steps", []) or [],
    }
    target_lesson = row.get("target_lesson_id")
    prerequisites = row.get("prerequisites", [])
    if not target_lesson and isinstance(prerequisites, list) and prerequisites:
        last = prerequisites[-1]
        if not isinstance(last, dict):
            return False
        target_lesson = last.get("lesson_id")
    expected["target_lesson_id"] = target_lesson
    return all(detail.get(key) == value for key, value in expected.items())


def localize_task(detail: dict, locale: str) -> dict:
    """Overlay only a reviewed task title and brief, or return canonical source."""
    source = {**detail, "task_text_locale": locales.SOURCE_LOCALE}
    locale = locale.lower()
    module = detail.get("node_id")
    if (
        locale == locales.SOURCE_LOCALE
        or not locales._LOCALE.fullmatch(locale)
        or not isinstance(module, str)
        or not locales._MODULE.fullmatch(module)
    ):
        return source

    source_path = locales.MODULES / f"{module}.yaml"
    target_path = locales.MODULES / locale / f"{module}.yaml"
    task_id = detail.get("id")
    if not isinstance(task_id, str) or not target_path.is_file():
        return source
    target_rows = _task_rows(locales._read(target_path), module)
    translated = target_rows.get(task_id) if target_rows is not None else None
    if translated is None or translated.get("task_translation_status") != "reviewed":
        return source
    if not source_path.is_file():
        return source
    source_rows = _task_rows(locales._read(source_path), module)
    if source_rows is None or list(source_rows) != list(target_rows):
        return source
    original = source_rows.get(task_id)
    if (
        original is None
        or _canonical_fields(original) != _canonical_fields(translated)
        or not _matches_source_detail(original, detail)
    ):
        return source
    title, brief = translated.get("title"), translated.get("brief")
    if not isinstance(title, str) or not title.strip() or not isinstance(brief, str):
        return source
    if not brief.strip():
        return source
    return {**detail, "title": title, "brief": brief, "task_text_locale": locale}
