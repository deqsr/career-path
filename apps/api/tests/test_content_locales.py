"""Focused tests for opt-in, reviewed lesson prose; no database used."""

import unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

import yaml

from app.content.locales import _read, localize_lesson


class LocaleTests(unittest.TestCase):
    def setUp(self):
        _read.cache_clear()
        self.addCleanup(_read.cache_clear)
        self.detail = {
            "id": "lesson-python-core-1", "node_id": "python-core",
            "title": "Друк", "outcome": "Надрукувати", "content_markdown": "Текст",
            "is_completed": True, "step_data": {"step": 1},
            "recommended_tasks": [{"id": "task-1", "status": "completed"}],
            "steps": [{"id": "step-1", "title": "Вивід", "content_markdown": "Текст.",
                       "code_example": "print(1)", "micro_task": {"prompt": "Вправа"}}],
        }
        self.lesson = {
            "id": self.detail["id"], "translation_status": "reviewed",
            "title": "Printing", "outcome": "Print a value",
            "steps": [{"title": "Output", "content": "Send a value to stdout.",
                       "code_example": "unreviewed replacement", "micro_task": {}}],
        }
        self.doc = {"id": "python-core", "lessons": [self.lesson]}

    def render(self, locale="en", document=None):
        raw = yaml.safe_dump(self.doc) if document is None else document
        with patch.object(Path, "is_file", return_value=True), patch.object(
            Path, "read_text", return_value=raw
        ):
            return localize_lesson(self.detail, locale)

    def test_reviewed_prose_only(self):
        original = deepcopy(self.detail)
        result = self.render("EN")
        self.assertEqual(result["lesson_text_locale"], "en")
        self.assertEqual(result["title"], "Printing")
        self.assertIn("Send a value to stdout.", result["content_markdown"])
        self.assertIn("print(1)", result["content_markdown"])
        for key in ("id", "node_id", "is_completed", "step_data", "recommended_tasks"):
            self.assertEqual(result[key], original[key])
        for key in ("id", "code_example", "micro_task"):
            self.assertEqual(result["steps"][0][key], original["steps"][0][key])
        self.assertEqual(self.detail, original)

    def test_unreviewed_and_missing_status_fall_back(self):
        for status in ("draft", None):
            _read.cache_clear()
            self.lesson["translation_status"] = status
            self.assertEqual(self.render(), {**self.detail, "lesson_text_locale": "uk"})

    def test_mismatch_or_malformed_falls_back_as_one_lesson(self):
        for mutation in ("missing-step", "wrong-module", "duplicate", "invalid-yaml"):
            with self.subTest(mutation=mutation):
                _read.cache_clear()
                doc = deepcopy(self.doc)
                if mutation == "missing-step":
                    doc["lessons"][0]["steps"] = []
                elif mutation == "wrong-module":
                    doc["id"] = "wrong"
                elif mutation == "duplicate":
                    doc["lessons"] *= 2
                raw = "[" if mutation == "invalid-yaml" else yaml.safe_dump(doc)
                self.assertEqual(self.render(document=raw), {**self.detail, "lesson_text_locale": "uk"})

    def test_missing_file_and_invalid_locale(self):
        with patch.object(Path, "is_file", return_value=False):
            self.assertEqual(localize_lesson(self.detail, "de")["lesson_text_locale"], "uk")
        with patch.object(Path, "is_file", side_effect=AssertionError("unexpected lookup")):
            for locale in ("uk", "../en", "/tmp", ""):
                self.assertEqual(localize_lesson(self.detail, locale)["lesson_text_locale"], "uk")
