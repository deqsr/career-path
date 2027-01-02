"""Pure tests for trusted authored context-manifest exercise, no repo artifact access."""
from copy import deepcopy
from pathlib import Path

import yaml

MODULE = Path(__file__).resolve().parents[1] / "app/content/modules/ai-backend.yaml"


def test_context_manifest_practice():
    data = yaml.safe_load(MODULE.read_text(encoding="utf-8"))
    task = next(row for row in data["tasks"] if row["id"] == "task-ai-21")
    assert task["target_lesson_id"] == "lesson-ai-11"
    namespace = {}
    exec(task["solution_code"], namespace)
    build = namespace["build_context_manifest"]
    good = {"commit": "B", "classification": "synthetic", "approved": True}
    catalog = {
        "z": good, "a": good, "unrelated": good,
        "old": {**good, "commit": "A"},
        "private": {**good, "classification": "private"},
        "unapproved": {**good, "approved": False},
        "truthy": {**good, "approved": 1},
        "unknown": {"commit": "B", "approved": True},
        "no_approval": {"commit": "B", "classification": "synthetic"},
        "old_private": {"commit": "A", "classification": "private", "approved": False},
    }
    required = ["z", "old", "missing", "a", "private", "unapproved", "truthy",
                "unknown", "no_approval", "old_private", "z", "missing"]
    before = deepcopy((required, catalog))
    assert build("B", required, catalog) == (
        ["z", "a"],
        [("old", "wrong_commit"), ("missing", "missing"), ("private", "not_synthetic"),
         ("unapproved", "not_approved"), ("truthy", "not_approved"), ("unknown", "not_synthetic"),
         ("no_approval", "not_approved"), ("old_private", "wrong_commit")],
    )
    assert (required, catalog) == before
    assert build("B", [], catalog) == ([], [])
    assert build("B", ["a", "a", "z"], catalog) == (["a", "z"], [])
    assert build("B", ["absent"], {}) == ([], [("absent", "missing")])
    assert build("A", ["a"], catalog) == ([], [("a", "wrong_commit")])
