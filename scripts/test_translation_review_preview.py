"""Synthetic regression checks for the read-only translation review preview."""

import copy
import io
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

from review_translation_preview import (
    inspect_module,
    lesson_source_sha256,
    read_module,
    report,
    show_prose,
)


class TranslationPreviewTests(unittest.TestCase):
    def setUp(self):
        self.source = {
            "id": "example",
            "lessons": [{
                "id": "lesson-a",
                "title": "Source title",
                "outcome": "Source outcome",
                "steps": [
                    {"id": "step-one", "title": "Source step", "content": "Source prose", "code_example": "print(1)"},
                    {"title": "Second", "content": "More source prose"},
                ],
            }],
        }
        self.target = copy.deepcopy(self.source)
        self.target["lessons"][0].update({
            "translation_status": "draft", "title": "English title", "outcome": "English outcome",
        })
        self.target["lessons"][0]["steps"][0]["content"] = "English prose"

    def test_draft_prose_and_no_mutation(self):
        original_before, target_before = copy.deepcopy(self.source), copy.deepcopy(self.target)
        rows, warnings = inspect_module(self.source, self.target, "example")
        self.assertEqual(warnings, [])
        a, b, status, problems = rows[0]
        self.assertEqual((status, problems), ("draft", []))
        output = io.StringIO()
        with redirect_stdout(output):
            show_prose(a, b)
        text = output.getvalue()
        for expected in ("Source title", "English title", "step-one", "no authored step ID", "English prose"):
            self.assertIn(expected, text)
        self.assertNotIn("print(1)", text)
        self.assertEqual((self.source, self.target), (original_before, target_before))

    def test_reviewed_marker_is_not_structural_approval(self):
        lesson = self.target["lessons"][0]
        lesson["translation_status"] = "reviewed"
        lesson["steps"][0]["id"] = "different"
        lesson["steps"][0]["code_example"] = "changed"
        lesson["steps"][0]["content"] = ""
        lesson["steps"].pop()
        rows, warnings = inspect_module(self.source, self.target, "example")
        self.assertTrue(warnings)
        self.assertEqual(rows[0][2], "reviewed")
        problems = rows[0][3]
        for expected in ("step count", "authored ID", "non-prose", "invalid translated content"):
            self.assertTrue(any(expected in item for item in problems), problems)

    def test_reviewed_requires_current_source_fingerprint(self):
        item = self.target["lessons"][0]
        item["translation_status"] = "reviewed"
        self.assertTrue(inspect_module(self.source, self.target, "example")[0][0][3])
        item["source_record_sha256"] = lesson_source_sha256(self.source["lessons"][0])
        self.assertEqual(inspect_module(self.source, self.target, "example")[0][0][3], [])
        self.source["lessons"][0]["steps"][0]["content"] = "New canonical prose"
        self.assertTrue(inspect_module(self.source, self.target, "example")[0][0][3])

    def test_preview_rejects_duplicate_review_status(self):
        raw = "id: example\\nlessons:\\n- id: lesson-a\\n  translation_status: draft\\n  translation_status: reviewed\\n"
        with patch.object(Path, "read_text", return_value=raw):
            self.assertIsNone(read_module(Path("/synthetic/example.yaml"))[0])

    def test_missing_unknown_and_duplicate(self):
        rows, warnings = inspect_module(self.source, None, "example")
        self.assertEqual((rows[0][2], warnings), ("missing-translation", []))
        self.target["lessons"][0].pop("translation_status")
        self.assertEqual(inspect_module(self.source, self.target, "example")[0][0][2], "missing-status")
        self.target["lessons"][0]["translation_status"] = "approved"
        self.assertEqual(inspect_module(self.source, self.target, "example")[0][0][2], "invalid-status")
        self.target["lessons"].append(copy.deepcopy(self.target["lessons"][0]))
        rows, warnings = inspect_module(self.source, self.target, "example")
        self.assertTrue(any("duplicate" in warning for warning in warnings))
        self.assertEqual(rows[0][2], "missing-translation")

    def test_report_lists_draft_and_exact_marker(self):
        root = Path("/synthetic-bundled-modules")
        source_path = root / "example.yaml"
        target_path = root / "en/example.yaml"

        def paths(directory, _pattern):
            return [source_path] if directory == root else [target_path]

        def read(path):
            return (self.source if path == source_path else self.target), None

        output = io.StringIO()
        with (
            patch.object(Path, "glob", paths),
            patch.object(Path, "is_file", lambda path: path in (source_path, target_path)),
            patch("review_translation_preview.read_module", side_effect=read),
            redirect_stdout(output),
        ):
            self.assertEqual(report(root, "en", "example", "lesson-a", True), 0)
        text = output.getvalue()
        self.assertIn("recorded marker: 'draft'", text)
        self.assertIn("Pending human review or structural re-check (1)", text)
        self.assertIn("English title", text)
        self.assertIn("Current source_record_sha256:", text)
        self.assertIn("No files changed", text)


if __name__ == "__main__":
    unittest.main()
