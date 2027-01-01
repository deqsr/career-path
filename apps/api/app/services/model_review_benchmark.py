"""Authored synthetic review cases, not a general model ranking."""

import json

CASE = {
    "case_id": "delivery-boundary-v1",
    "requirement": "Free delivery applies when the order total is at least 100.",
    "code": "def free_delivery(total):\n    return total > 100",
    "rubric": [
        {"id": "line", "description": "Identify the faulty comparison line."},
        {"id": "boundary", "description": "Pick the boundary input that reveals the mismatch."},
        {"id": "expected", "description": "Predict the required result for the boundary input."},
        {"id": "actual", "description": "Predict the current result for that input."},
        {"id": "fix", "description": "Identify the required inclusive comparison operator."},
    ],
    "limitations": "One synthetic, deterministic review exercise; not a model ranking or quality guarantee.",
}


MUTATION_CASE = {
    "case_id": "shared-default-list-v1",
    "requirement": (
        "Each call without an explicit history must start with an independent empty list. "
        "The function should return 1 on both remember(10) and the following remember(20)."
    ),
    "code": "def remember(value, history=[]):\n    history.append(value)\n    return len(history)",
    "rubric": [
        {"id": "line", "description": "Identify the line declaring persistent default state."},
        {"id": "first", "description": "Predict the first call's return value."},
        {"id": "second", "description": "Predict the following call's actual return value."},
        {"id": "expected", "description": "Identify the required second call return value."},
        {"id": "cause", "description": "Recognize that a mutable default is reused across calls."},
    ],
    "limitations": CASE["limitations"],
}
CASES = {case["case_id"]: case for case in (CASE, MUTATION_CASE)}


def review_prompt(case_id: str = CASE["case_id"]) -> list[dict[str, str]]:
    case = CASES[case_id]
    if case_id == MUTATION_CASE["case_id"]:
        return [{
            "role": "user",
            "content": (
                "Review this synthetic Python example in a fresh interpreter, reasoning only. "
                "Two calls occur in order: remember(10), then remember(20). "
                "Return only JSON with integer line (1-indexed), first (actual first return), "
                "second (actual second return), expected (required second return), and Boolean "
                "shared_default (whether the default list persists across calls). "
                "Requirement: " + case["requirement"] + "\nCode:\n" + case["code"]
            ),
        }]
    return [{
        "role": "user",
        "content": (
            "Review this synthetic Python example against its requirement. No execution. "
            "Identify the faulty line (1-indexed), a boundary input that exposes it, "
            "expected Boolean result, actual Boolean result and corrected comparison operator. "
            "Return only JSON with integer line, numeric input, Boolean expected and actual, "
            'and string operator. Requirement: ' + CASE["requirement"] + "\nCode:\n" + CASE["code"]
        ),
    }]


def grade_synthetic_review(content: str, case_id: str = CASE["case_id"]) -> dict:
    """Check structured labels, never execute code or return provider prose."""
    if len(content) > 512:
        raise ValueError("invalid result")
    answer = json.loads(content)
    if not isinstance(answer, dict):
        raise ValueError("invalid result")
    case = CASES[case_id]
    if case_id == MUTATION_CASE["case_id"]:
        checks = {
            "line": type(answer.get("line")) is int and answer["line"] == 1,
            "first": type(answer.get("first")) is int and answer["first"] == 1,
            "second": type(answer.get("second")) is int and answer["second"] == 2,
            "expected": type(answer.get("expected")) is int and answer["expected"] == 1,
            "cause": answer.get("shared_default") is True,
        }
    else:
        input_value = answer.get("input")
        boundary = type(input_value) in (int, float) and input_value == 100
        checks = {
            "line": type(answer.get("line")) is int and answer["line"] == 2,
            "boundary": boundary,
            "expected": boundary and answer.get("expected") is True,
            "actual": boundary and answer.get("actual") is False,
            "fix": answer.get("operator") == ">=",
        }
    return {
        "case_id": case["case_id"],
        "checks": [{"id": entry["id"], "description": entry["description"],
                    "met": checks[entry["id"]]} for entry in case["rubric"]],
        "met_count": sum(checks.values()),
        "check_count": len(checks),
        "executed": False,
        "limitations": case["limitations"],
    }
