"""Regression fixtures for the documented bundled-translation authoring gate."""

import copy
import io
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import yaml

from review_translation_preview import lesson_source_sha256
from validate_translations import main, validate


class TranslationValidationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = {"id": "example", "lessons": [{
            "id": "lesson-a", "title": "Source title", "outcome": "Source outcome",
            "steps": [{"title": "Step", "content": "Source body", "micro_task": {"attempts": 1}}],
        }]}
        self.target = copy.deepcopy(self.source)
        self.target["lessons"][0].update(title="Translated title", translation_status="draft")

    def write(self, locale="en"):
        (self.root / locale).mkdir(exist_ok=True)
        (self.root / "example.yaml").write_text(yaml.safe_dump(self.source), encoding="utf-8")
        (self.root / locale / "example.yaml").write_text(yaml.safe_dump(self.target), encoding="utf-8")

    def check(self):
        before = {path: path.read_bytes() for path in self.root.rglob("*.yaml")}
        result = validate(self.root)
        self.assertEqual(before, {path: path.read_bytes() for path in self.root.rglob("*.yaml")})
        return result

    def test_draft_passes_without_fingerprint(self):
        self.write()
        self.assertEqual(self.check(), (1, []))

    def test_reviewed_missing_and_stale_fingerprint_fail(self):
        target = self.target["lessons"][0]
        target["translation_status"] = "reviewed"
        self.write()
        self.assertIn("en/example.yaml/lesson-a: source_record_sha256 missing or stale", self.check()[1][0])
        output = io.StringIO()
        with patch("validate_translations.MODULES", self.root), redirect_stdout(output):
            self.assertEqual(main(), 1)
        self.assertIn("checked 1 translated modules, 1 errors", output.getvalue())
        target["source_record_sha256"] = lesson_source_sha256(self.source["lessons"][0])
        self.write()
        self.assertEqual(self.check(), (1, []))
        self.source["lessons"][0]["steps"][0]["content"] = "New canonical source meaning"
        self.write()
        self.assertIn("source_record_sha256 missing or stale", self.check()[1][0])

    def test_type_sensitive_canonical_fields_across_locales(self):
        self.write()
        self.target["lessons"][0]["steps"][0]["micro_task"]["attempts"] = True
        self.write("es")
        checked, errors = self.check()
        self.assertEqual(checked, 2)
        self.assertEqual(len(errors), 1)
        self.assertIn("es/example.yaml/lesson-a", errors[0])
        self.assertIn("step[1].micro_task.attempts (type differs: int → bool)", errors[0])

    def test_reject_duplicate_keys_instead_of_using_last_marker(self):
        self.write()
        path = self.root / "en/example.yaml"
        path.write_text("id: example\nlessons:\n- id: lesson-a\n  translation_status: draft\n  translation_status: reviewed\n", encoding="utf-8")
        checked, errors = self.check()
        self.assertEqual(checked, 1)
        self.assertIn("translation cannot read or parse YAML", errors[0])


if __name__ == "__main__":
    unittest.main()
