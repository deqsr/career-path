"""Focused tests for opt-in, reviewed lesson prose; no database used."""

import unittest
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

import yaml

from app.content.locales import _read, lesson_source_sha256, localize_lesson, localize_module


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
                       "code_example": "print(1)", "micro_task": {"prompt": "Вправа"}}],
        }
        self.doc = {"id": "python-core", "lessons": [self.lesson]}
        self.canonical = {"id": "python-core", "lessons": [{
            "id": self.detail["id"], "title": self.detail["title"], "outcome": self.detail["outcome"],
            "steps": [{"title": "Вивід", "content": "Текст.", "code_example": "print(1)",
                       "micro_task": {"prompt": "Вправа"}}],
        }]}
        self.lesson["source_record_sha256"] = lesson_source_sha256(self.canonical["lessons"][0])

    def render(self, locale="en", document=None):
        raw = yaml.safe_dump(self.doc) if document is None else document
        with patch.object(Path, "is_file", return_value=True), patch.object(
            Path, "read_text", autospec=True,
            side_effect=lambda path, **kw: raw if path.parent.name == "en" else yaml.safe_dump(self.canonical)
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

    def test_ambiguous_duplicate_status_and_nested_fields_fall_back(self):
        raw = yaml.safe_dump(self.doc)
        for duplicate in (
            raw.replace("translation_status: reviewed", "translation_status: draft\\n  translation_status: reviewed").replace("\\n", "\n"),
            raw.replace("code_example: print(1)", "code_example: first\\n    code_example: print(1)").replace("\\n", "\n"),
        ):
            _read.cache_clear()
            self.assertNotEqual(raw, duplicate)
            self.assertEqual(self.render(document=duplicate), {**self.detail, "lesson_text_locale": "uk"})

    def test_malformed_scalar_and_recursive_yaml_fall_back(self):
        for raw in ("id: 2024-02-31\n", "recursive: &a [*a]\n", "a: " + "[" * 1000):
            _read.cache_clear()
            self.assertEqual(self.render(document=raw), {**self.detail, "lesson_text_locale": "uk"})

    def test_reviewed_missing_or_stale_source_fingerprint_falls_back(self):
        for fingerprint in (None, "0" * 64):
            _read.cache_clear()
            self.lesson["source_record_sha256"] = fingerprint
            self.assertEqual(self.render()["lesson_text_locale"], "uk")

    def test_reviewed_source_prose_changed_with_database_falls_back(self):
        self.canonical["lessons"][0]["steps"][0]["content"] = "New text"
        self.detail["steps"][0]["content_markdown"] = "New text"
        self.assertEqual(self.render()["lesson_text_locale"], "uk")

    def test_reviewed_step_setup_drift_falls_back(self):
        self.lesson["steps"][0]["code_example"] = "different"
        self.assertEqual(self.render()["lesson_text_locale"], "uk")

    def test_reviewed_lesson_metadata_type_drift_falls_back(self):
        canonical = self.canonical["lessons"][0]
        canonical["sequence"] = 1
        self.lesson["sequence"] = 1
        self.lesson["source_record_sha256"] = lesson_source_sha256(canonical)
        self.assertEqual(self.render()["lesson_text_locale"], "en")
        for value in (True, 1.0):
            with self.subTest(value=value):
                _read.cache_clear()
                self.lesson["sequence"] = value
                self.assertEqual(self.render(), {**self.detail, "lesson_text_locale": "uk"})

    def test_reviewed_nested_step_type_drift_falls_back(self):
        canonical = self.canonical["lessons"][0]
        exercise = {"prompt": "Вправа", "limits": [{"attempts": 1}]}
        canonical["steps"][0]["micro_task"] = deepcopy(exercise)
        self.lesson["steps"][0]["micro_task"] = deepcopy(exercise)
        self.detail["steps"][0]["micro_task"] = deepcopy(exercise)
        self.lesson["source_record_sha256"] = lesson_source_sha256(canonical)
        result = self.render()
        self.assertEqual(result["lesson_text_locale"], "en")
        self.assertEqual(result["steps"][0]["micro_task"], exercise)
        for value in (True, 1.0):
            with self.subTest(value=value):
                _read.cache_clear()
                self.lesson["steps"][0]["micro_task"]["limits"][0]["attempts"] = value
                self.assertEqual(self.render(), {**self.detail, "lesson_text_locale": "uk"})

    def test_reviewed_stale_database_exercise_type_falls_back(self):
        canonical = self.canonical["lessons"][0]
        exercise = {"prompt": "Вправа", "limits": [{"attempts": 1}]}
        canonical["steps"][0]["micro_task"] = deepcopy(exercise)
        self.lesson["steps"][0]["micro_task"] = deepcopy(exercise)
        self.detail["steps"][0]["micro_task"] = deepcopy(exercise)
        self.lesson["source_record_sha256"] = lesson_source_sha256(canonical)
        self.assertEqual(self.render()["lesson_text_locale"], "en")
        for value in (True, 1.0):
            with self.subTest(value=value):
                _read.cache_clear()
                self.detail["steps"][0]["micro_task"]["limits"][0]["attempts"] = value
                self.assertEqual(self.render(), {**self.detail, "lesson_text_locale": "uk"})

    def test_reviewed_stale_database_source_falls_back(self):
        self.detail["steps"][0]["content_markdown"] = "old source"
        self.assertEqual(self.render()["lesson_text_locale"], "uk")

    def test_reviewed_reordered_steps_fall_back(self):
        self.canonical["lessons"][0]["steps"].append({
            "title": "Two", "content": "Second", "code_example": "print(2)",
        })
        self.detail["steps"].append({
            "id": "step-2", "title": "Two", "content_markdown": "Second",
            "code_example": "print(2)",
        })
        self.lesson["source_record_sha256"] = lesson_source_sha256(self.canonical["lessons"][0])
        self.lesson["steps"].insert(0, {"title": "Second", "content": "Two", "code_example": "print(2)"})
        self.assertEqual(self.render()["lesson_text_locale"], "uk")

    def test_missing_file_and_invalid_locale(self):
        with patch.object(Path, "is_file", return_value=False):
            self.assertEqual(localize_lesson(self.detail, "de")["lesson_text_locale"], "uk")
        with patch.object(Path, "is_file", side_effect=AssertionError("unexpected lookup")):
            for locale in ("uk", "../en", "/tmp", ""):
                self.assertEqual(localize_lesson(self.detail, locale)["lesson_text_locale"], "uk")

class ModuleLocaleTests(unittest.TestCase):
    def setUp(self):
        _read.cache_clear()
        self.addCleanup(_read.cache_clear)
        self.detail = {
            "id": "python-core",
            "title": "Python",
            "summary": "Основи",
            "sequence": 1,
            "prerequisites": ["intro"],
            "estimated_hours": 20,
            "market_relevance": "Канонічний текст",
            "lessons": [{"id": "lesson-1", "title": "Друк", "is_completed": True}],
            "tasks": [{"id": "task-1", "status": "completed"}],
            "quiz": {"best_score": 80},
        }
        self.doc = {
            "id": "python-core",
            "module_translation_status": "reviewed",
            "title": "Python fundamentals",
            "summary": "Learning Python",
            "sequence": 1,
            "prerequisites": ["intro"],
            "lessons": [{"id": "lesson-1", "translation_status": "reviewed"}],
            "tasks": [{"id": "wrong-task", "status": "not_started"}],
            "market_relevance": "Unapproved replacement",
            "estimated_hours": 999,
        }

    def render(self, locale="en", raw=None):
        with patch.object(Path, "is_file", return_value=True), patch.object(
            Path, "read_text", return_value=yaml.safe_dump(self.doc) if raw is None else raw
        ):
            return localize_module(self.detail, locale)

    def assert_source(self, result):
        self.assertEqual(result, {**self.detail, "module_text_locale": "uk"})

    def test_reviewed_title_and_summary_only(self):
        original = deepcopy(self.detail)
        self.assertEqual(
            self.render("EN"),
            {
                **original,
                "title": "Python fundamentals",
                "summary": "Learning Python",
                "module_text_locale": "en",
            },
        )
        self.assertEqual(self.detail, original)

    def test_lesson_review_cannot_promote_module_metadata(self):
        for status in ("draft", None, "published"):
            with self.subTest(status=status):
                _read.cache_clear()
                self.doc["module_translation_status"] = status
                self.assert_source(self.render())
        _read.cache_clear()
        del self.doc["module_translation_status"]
        self.assert_source(self.render())

    def test_invalid_content_or_mismatched_identity_falls_back(self):
        for key, value in (
            ("id", "wrong"),
            ("sequence", 999),
            ("prerequisites", []),
            ("title", " "),
            ("title", True),
            ("summary", None),
            ("summary", " "),
        ):
            with self.subTest(key=key, value=value):
                _read.cache_clear()
                doc = {**self.doc, key: value}
                self.assert_source(self.render(raw=yaml.safe_dump(doc)))
        _read.cache_clear()
        self.assert_source(self.render(raw="["))

    def test_missing_file_and_invalid_locale_fall_back(self):
        with patch.object(Path, "is_file", return_value=False):
            self.assert_source(localize_module(self.detail, "en"))
        with patch.object(Path, "is_file", side_effect=AssertionError("unexpected lookup")):
            for locale in ("uk", "../en", "/tmp", ""):
                self.assert_source(localize_module(self.detail, locale))

