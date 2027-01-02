"""Independent task statement locale gate tests; no database or filesystem writes."""

import unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

from app.content import locales
from app.content.task_locales import localize_task


class TaskLocaleTests(unittest.TestCase):
    def setUp(self):
        self.task = {
            "id": "task-one",
            "title": "Назва",
            "brief": "Умова",
            "task_kind": "code",
            "estimated_minutes": 10,
            "acceptance_criteria": ["Критерій"],
            "starter_code": "pass",
            "solution_code": "print(1)",
            "solution_explanation": "Пояснення",
            "prerequisites": [{"lesson_id": "lesson-one"}],
            "bonus_xp": 20,
            "sequence": 1,
            "hints": [{"content": "Підказка", "level": 1}],
        }
        self.source = {
            "id": "python-core",
            "tasks": [self.task, {"id": "task-two"}],
        }
        self.target = deepcopy(self.source)
        self.translated = self.target["tasks"][0]
        self.translated.update({
            "title": "Title", "brief": "Statement", "task_translation_status": "reviewed",
        })
        self.detail = {
            **{key: self.task[key] for key in (
                "id", "title", "brief", "task_kind", "estimated_minutes",
                "acceptance_criteria", "starter_code", "solution_code",
                "solution_explanation", "prerequisites", "bonus_xp",
            )},
            "node_id": "python-core",
            "target_lesson_id": "lesson-one",
            "decomposition_steps": [],
            "status": "completed",
            "submitted_code": "user code",
            "revealed_hints": [{"content": "Підказка"}],
            "next_task": {"id": "task-two", "title": "Назва"},
        }

    def render(self, locale="en"):
        def read(path):
            return self.target if path.parent.name == "en" else self.source

        with patch.object(Path, "is_file", return_value=True), patch.object(
            locales, "_read", side_effect=read,
        ):
            return localize_task(self.detail, locale)

    def assert_source(self, result):
        self.assertEqual(result, {**self.detail, "task_text_locale": "uk"})

    def test_reviewed_statement_only(self):
        original = deepcopy(self.detail)
        self.assertEqual(self.render("EN"), {
            **original, "title": "Title", "brief": "Statement", "task_text_locale": "en",
        })
        self.assertEqual(self.detail, original)

    def test_only_independent_reviewed_status_served(self):
        self.target["module_translation_status"] = "reviewed"
        self.translated["translation_status"] = "reviewed"
        for status in ("draft", "published", None):
            with self.subTest(status=status):
                self.translated["task_translation_status"] = status
                self.assert_source(self.render())
        del self.translated["task_translation_status"]
        self.assert_source(self.render())

    def test_canonical_fields_and_source_detail_drift_fall_back(self):
        for key, value in (
            ("acceptance_criteria", ["Different"]),
            ("starter_code", "replacement"),
            ("solution_code", "replacement"),
            ("hints", []),
            ("prerequisites", []),
            ("sequence", 999),
            ("task_kind", "thinking"),
        ):
            with self.subTest(key=key):
                self.target["tasks"][0] = {**self.translated, key: value}
                self.assert_source(self.render())
        self.target["tasks"][0] = self.translated
        for key in ("brief", "acceptance_criteria", "target_lesson_id"):
            with self.subTest(stale=key):
                before = self.detail[key]
                self.detail[key] = "stale"
                self.assert_source(self.render())
                self.detail[key] = before

    def test_invalid_text_and_task_identity_shape_fall_back(self):
        for key, value in (("title", " "), ("brief", ""), ("brief", True), ("id", "different")):
            with self.subTest(key=key):
                self.target["tasks"][0] = {**self.translated, key: value}
                self.assert_source(self.render())
        self.target["tasks"][0] = self.translated
        self.target["tasks"].reverse()
        self.assert_source(self.render())
        self.target["tasks"].reverse()
        self.target["tasks"].append(deepcopy(self.translated))
        self.assert_source(self.render())
        self.target["tasks"].pop()
        self.target["id"] = "different"
        self.assert_source(self.render())

    def test_missing_file_and_invalid_locale_fall_back(self):
        with patch.object(Path, "is_file", return_value=False):
            self.assert_source(localize_task(self.detail, "en"))
        with patch.object(Path, "is_file", side_effect=AssertionError("unexpected lookup")):
            for locale in ("uk", "../en", "/tmp", ""):
                self.assert_source(localize_task(self.detail, locale))

    def test_unparseable_documents_fall_back(self):
        with patch.object(Path, "is_file", return_value=True), patch.object(
            locales, "_read", return_value={},
        ):
            self.assert_source(localize_task(self.detail, "en"))

    def test_draft_does_not_read_canonical_source(self):
        self.translated["task_translation_status"] = "draft"
        with patch.object(Path, "is_file", return_value=True), patch.object(
            locales, "_read", return_value=self.target,
        ) as read:
            self.assert_source(localize_task(self.detail, "en"))
            self.assertEqual(read.call_count, 1)
            self.assertEqual(read.call_args.args[0].parent.name, "en")
