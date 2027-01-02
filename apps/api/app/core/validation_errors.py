"""Return stable request-validation categories without reflecting rejected input."""

from collections.abc import Mapping

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# Pydantic's raw errors may contain input, context and custom messages. Never
# serialize those objects or the exception body. Only these fixed labels leave
# the server, including when a credential-bearing nested object is rejected.
_MESSAGES = {
    "missing": "Обов’язкове значення відсутнє.",
    "extra_forbidden": "Неочікуване поле.",
    "json_invalid": "Некоректний JSON.",
    "string_type": "Очікується текст.",
    "string_too_short": "Значення закоротке.",
    "string_too_long": "Значення задовге.",
    "string_pattern_mismatch": "Некоректний формат значення.",
    "int_type": "Очікується ціле число.",
    "int_parsing": "Некоректне ціле число.",
    "float_type": "Очікується число.",
    "float_parsing": "Некоректне число.",
    "bool_type": "Очікується логічне значення.",
    "bool_parsing": "Некоректне логічне значення.",
    "list_type": "Очікується список.",
    "dict_type": "Очікується об’єкт.",
    "model_type": "Очікується об’єкт.",
    "model_attributes_type": "Очікується об’єкт.",
    "too_short": "Недостатня кількість значень.",
    "too_long": "Забагато значень.",
    "greater_than": "Значення поза дозволеним діапазоном.",
    "greater_than_equal": "Значення поза дозволеним діапазоном.",
    "less_than": "Значення поза дозволеним діапазоном.",
    "less_than_equal": "Значення поза дозволеним діапазоном.",
    "literal_error": "Значення не підтримується.",
    "enum": "Значення не підтримується.",
    "union_tag_invalid": "Тип значення не підтримується.",
    "union_tag_not_found": "Тип значення відсутній.",
    "url_parsing": "Некоректна адреса URL.",
    "url_scheme": "Схема URL не підтримується.",
    "url_too_long": "Адреса URL задовга.",
}
_GENERIC = "Некоректне значення."
_SOURCES = {"body", "query", "path", "header", "cookie"}
_MAX_ERRORS = 20


def sanitized_validation_details(errors: list) -> list[dict]:
    details = []
    for error in errors[:_MAX_ERRORS]:
        if not isinstance(error, Mapping):
            details.append({"loc": [], "msg": _GENERIC, "type": "invalid_value"})
            continue
        code = error.get("type")
        if not isinstance(code, str) or code not in _MESSAGES:
            code = "invalid_value"
        raw_loc = error.get("loc")
        first = raw_loc[0] if isinstance(raw_loc, (list, tuple)) and raw_loc else None
        # Even deeper location components can be arbitrary request dictionary
        # keys. Expose only the fixed request-surface indicator, not field names.
        loc = [first] if isinstance(first, str) and first in _SOURCES else []
        details.append({"loc": loc, "msg": _MESSAGES.get(code, _GENERIC), "type": code})
    if len(errors) > _MAX_ERRORS:
        details.append({"loc": [], "msg": "Є додаткові некоректні значення.", "type": "additional_errors"})
    return details or [{"loc": [], "msg": _GENERIC, "type": "invalid_value"}]


async def request_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(status_code=422, content={"detail": sanitized_validation_details(exc.errors())})
