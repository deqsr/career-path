"""Trusted authored synthetic compatibility practice, never learner code."""
from copy import deepcopy
from pathlib import Path

import yaml

MODULE = Path(__file__).resolve().parents[1] / "app/content/modules/ai-backend.yaml"


def test_compatibility_practice():
    doc = yaml.safe_load(MODULE.read_text(encoding="utf-8"))
    lesson = next(row for row in doc["lessons"] if row["id"] == "lesson-ai-14")
    task = next(row for row in doc["tasks"] if row["id"] == "task-ai-20")
    assert task["target_lesson_id"] == lesson["id"]
    micro = lesson["steps"][1]["micro_task"]
    namespace = {}
    exec(micro["solution_code"], namespace)
    exec(micro["test_code"], namespace)
    namespace = {}
    exec(task["solution_code"], namespace)
    normalize = namespace["normalize_preferences"]
    valid = [
        ({"enabled": True}, "all"), ({"enabled": False}, "off"),
        ({"mode": "all"}, "all"), ({"mode": "off"}, "off"),
        ({"mode": "digest"}, "digest"), ({"enabled": True, "mode": "digest"}, "digest"),
        ({"enabled": False, "mode": "off"}, "off"),
        ({"enabled": True, "mode": "all", "other": 42}, "all"),
    ]
    for data, expected in valid:
        original = deepcopy(data)
        assert normalize(data) == expected
        assert data == original
    invalid = [
        {}, {"enabled": 0}, {"enabled": 1}, {"enabled": "false"},
        {"mode": None}, {"mode": "unknown"}, {"mode": []},
        {"enabled": False, "mode": "digest"}, {"enabled": True, "mode": "off"},
        {"enabled": None, "mode": "all"},
    ]
    for data in invalid:
        original = deepcopy(data)
        try:
            normalize(data)
        except ValueError:
            pass
        else:
            raise AssertionError(data)
        assert data == original
