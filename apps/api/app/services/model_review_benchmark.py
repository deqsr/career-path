"""One fixed synthetic review exercise, not a general model ranking."""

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


def review_prompt() -> list[dict[str, str]]:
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


def grade_synthetic_review(content: str) -> dict:
    """Check structured labels, never execute code or return provider prose."""
    if len(content) > 512:
        raise ValueError("invalid result")
    answer = json.loads(content)
    if not isinstance(answer, dict):
        raise ValueError("invalid result")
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
        "case_id": CASE["case_id"],
        "checks": [{"id": entry["id"], "description": entry["description"],
                    "met": checks[entry["id"]]} for entry in CASE["rubric"]],
        "met_count": sum(checks.values()),
        "check_count": len(checks),
        "executed": False,
        "limitations": CASE["limitations"],
    }
