"""Read-only task supplement editorial preview regressions."""

import copy
import io
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

from review_translation_preview import (
    inspect_task_supplement,
    read_task_supplement,
    report_task_supplements,
)


class TaskSupplementTests(unittest.TestCase):
    def setUp(self):
        self.source = {
            "id": "example",
            "tasks": [
                {"id": "task-a", "title": "Назва", "brief": "Умова",
                 "target_lesson_id": "lesson-a", "test_code": "PRIVATE_TEST"},
                {"id": "task-b", "title": "Назва 2", "brief": "Умова 2",
                 "target_lesson_id": "lesson-b", "starter_code": "PRIVATE_STARTER"},
            ],
        }
        self.supplement = {
            "source_commit": "a" * 40,
            "module_id": "example",
            "source_locale": "uk",
            "target_locale": "en",
            "tasks": [{
                "id": "task-a", "source_task_position": 1, "target_lesson_id": "lesson-a",
                "source_title": "Назва", "source_brief": "Умова",
                "title": "English task", "brief": "English statement",
                "task_translation_status": "draft",
            }],
        }

    def check(self):
        return inspect_task_supplement(self.source, self.supplement, "example", "en")

    def test_partial_draft_and_missing_supplement(self):
        initial = copy.deepcopy(self.supplement)
        rows, warnings = self.check()
        self.assertEqual(warnings, [])
        self.assertEqual([row[2] for row in rows], ["draft", "missing-translation"])
        self.assertEqual(rows[0][3], [])
        self.assertEqual(self.supplement, initial)
        rows, warnings = inspect_task_supplement(self.source, None, "example", "en")
        self.assertEqual(warnings, [])
        self.assertEqual([row[2] for row in rows], ["missing-translation"] * 2)

    def test_reject_drift_and_extra_fields(self):
        row = self.supplement["tasks"][0]
        row.update(source_title="Changed", source_brief="Changed", source_task_position=True,
                   target_lesson_id="wrong", brief="", task_translation_status="published",
                   acceptance_criteria=["hidden"], starter_code="hidden")
        self.supplement["code"] = "hidden"
        rows, warnings = self.check()
        self.assertTrue(any("top-level" in item for item in warnings))
        problems = rows[0][3]
        for expected in ("unexpected fields", "position differs", "lesson ID differs",
                         "source title", "source brief", "translated brief", "translation_status"):
            self.assertTrue(any(expected in item for item in problems), problems)

    def test_unknown_reordered_and_duplicate_ids(self):
        a = self.supplement["tasks"][0]
        b = {**a, "id": "task-b", "source_task_position": 2,
             "target_lesson_id": "lesson-b", "source_title": "Назва 2", "source_brief": "Умова 2"}
        self.supplement["tasks"] = [b, a]
        self.assertTrue(any("source order" in item for item in self.check()[1]))
        self.supplement["tasks"] = [a, {**b, "id": "proposed-task-c"}]
        self.assertTrue(any("unknown task IDs" in item for item in self.check()[1]))
        self.supplement["tasks"] = [a, copy.deepcopy(a)]
        self.assertTrue(any("duplicate task IDs" in item for item in self.check()[1]))
        self.assertEqual(self.check()[0][0][2], "missing-translation")

    def test_reviewed_marker_is_not_approval_and_missing_status_errors(self):
        row = self.supplement["tasks"][0]
        row["task_translation_status"] = "reviewed"
        rows, warnings = self.check()
        self.assertEqual((rows[0][2], rows[0][3], warnings), ("reviewed", [], []))
        del row["task_translation_status"]
        self.assertEqual(self.check()[0][0][2], "missing-status")

    def test_duplicate_mapping_keys_rejected(self):
        with patch.object(Path, "read_text", return_value="module_id: a\nmodule_id: b\n"):
            result, error = read_task_supplement(Path("example.yaml"))
        self.assertIsNone(result)
        self.assertIn("unique-key YAML", error)

    def test_report_coverage_preview_and_no_code(self):
        root = Path("/source")
        drafts = Path("/drafts")
        source_path = root / "example.yaml"
        target_path = drafts / "example-task-statements.en.yaml"

        def paths(directory, _pattern):
            return [source_path] if directory == root else [target_path]

        output = io.StringIO()
        with (
            patch.object(Path, "glob", paths),
            patch.object(Path, "is_file", lambda path: path in (source_path, target_path)),
            patch("review_translation_preview.read_module", return_value=(self.source, None)),
            patch("review_translation_preview.read_task_supplement", return_value=(self.supplement, None)),
            redirect_stdout(output),
        ):
            self.assertEqual(report_task_supplements(root, drafts, "en", "example", "task-a", True), 0)
        result = output.getvalue()
        self.assertIn("coverage 1/2; missing 1", result)
        self.assertIn("English statement", result)
        self.assertIn("missing-translation=1", result)
        self.assertIn("markers are not approval", result)
        self.assertNotIn("PRIVATE_TEST", result)
        self.assertNotIn("PRIVATE_STARTER", result)
        self.assertIn("No files changed", result)


if __name__ == "__main__":
    unittest.main()
