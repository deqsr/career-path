"""Regression checks for trusted authored toy release-decision exercise only."""
from copy import deepcopy
from pathlib import Path

import yaml

MODULE = Path(__file__).resolve().parents[1] / "app/content/modules/ai-backend.yaml"


def test_release_evidence_practice():
    source = yaml.safe_load(MODULE.read_text(encoding="utf-8"))
    lesson = next(row for row in source["lessons"] if row["id"] == "lesson-ai-13")
    task = next(row for row in source["tasks"] if row["id"] == "task-ai-19")
    assert task["target_lesson_id"] == lesson["id"]
    micro = lesson["steps"][1]["micro_task"]
    # These are fixed, repository-authored pure examples, never learner input.
    namespace = {}
    exec(micro["solution_code"], namespace)
    exec(micro["test_code"], namespace)
    namespace = {}
    exec(task["solution_code"], namespace)
    decide = namespace["release_holds"]
    passed = {"commit": "B", "status": "PASS"}
    receipts = {"contract": passed, "integration": passed}
    original = deepcopy(receipts)
    assert decide("B", receipts, True) == []
    assert receipts == original
    assert decide("B", {}, False) == [
        "contract:missing", "integration:missing", "rollback:not_ready",
    ]
    assert decide("B", {"contract": {"commit": "A", "status": "PASS"}, "integration": passed}, True) == [
        "contract:wrong_commit",
    ]
    for status in ("FAIL", "NOT_RUN"):
        assert decide("B", {"contract": passed, "integration": {"commit": "B", "status": status}}, True) == [
            "integration:not_passed",
        ]
    assert decide("B", receipts, 1) == ["rollback:not_ready"]
    assert decide("B", {"contract": None, "other": passed}, True) == [
        "contract:missing", "integration:missing",
    ]
    assert decide("B", {"contract": {"commit": "A", "status": "FAIL"}, "integration": {"commit": "B"}}, False) == [
        "contract:wrong_commit", "integration:not_passed", "rollback:not_ready",
    ]
