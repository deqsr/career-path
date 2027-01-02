"""Synthetic reviewed display gates; no DB or model provider required."""

import unittest
from copy import deepcopy
from types import SimpleNamespace
from unittest.mock import patch

from app.content import assessment_locales as service


class AssessmentLocaleTests(unittest.TestCase):
    def setUp(self):
        self.quiz = {
            "id": "quiz-1", "prompt": "Source prompt", "options": ["A", "B", "C"],
            "correct_index": 1, "explanation": "Source rationale", "difficulty": 1,
        }
        self.interview = {
            "id": "interview-1", "question": "Source question", "model_answer": "Source answer",
            "key_points": ["One"], "red_flags": ["Two"], "star_example": {"situation": "Three"},
            "difficulty": 1,
        }
        self.source = {"id": "module", "quizzes": [self.quiz],
                       "interview_questions": [self.interview]}
        self.target = deepcopy(self.source)
        self.tq = self.target["quizzes"][0]
        self.tq.update(prompt="English prompt", options=["First", "Second", "Third"],
                       explanation="English rationale", quiz_translation_status="reviewed",
                       source_record_sha256=service.source_record_sha256(self.quiz))
        self.ti = self.target["interview_questions"][0]
        self.ti.update(question="English question", model_answer="English answer",
                       key_points=["First"], red_flags=["Second"], star_example={"situation": "Third"},
                       interview_translation_status="reviewed",
                       source_record_sha256=service.source_record_sha256(self.interview))
        self.q = SimpleNamespace(node_id="module", **self.quiz)
        self.display = {"id": self.q.id, "node_id": "module",
                        "prompt": self.q.prompt, "options": self.q.options}
        self.idisplay = {**self.interview, "category": "general", "grade": "Junior",
                         "company_type": "Fintech / Product SaaS"}
        self.exists = patch("pathlib.Path.is_file", return_value=True)
        self.read = patch.object(service.locales, "_read",
                                 side_effect=lambda path: self.target if path.parent.name == "en" else self.source)
        self.exists.start()
        self.read.start()
        self.addCleanup(self.read.stop)
        self.addCleanup(self.exists.stop)

    def quiz_display(self, locale="en"):
        return service.localize_quiz_question(self.display, self.q, locale)

    def interview_display(self, locale="en"):
        return service.localize_interview_question(self.idisplay, "module", locale)

    def test_quiz_reviewed_no_answer_leak_and_no_mutation(self):
        original = deepcopy(self.source)
        result = self.quiz_display()
        self.assertEqual(result["quiz_text_locale"], "en")
        self.assertEqual(result["options"], ["First", "Second", "Third"])
        self.assertEqual(set(result), set(self.display) | {"quiz_text_locale"})
        self.assertEqual(self.q.correct_index, 1)
        self.assertEqual(self.source, original)

    def test_quiz_draft_missing_or_invalid(self):
        for status in ("draft", None, "invalid"):
            self.tq["quiz_translation_status"] = status
            self.assertEqual(self.quiz_display()["quiz_text_locale"], "uk")

    def test_quiz_source_changed_or_database_stale(self):
        self.tq["source_record_sha256"] = "0" * 64
        self.assertEqual(self.quiz_display()["quiz_text_locale"], "uk")
        self.tq["source_record_sha256"] = service.source_record_sha256(self.quiz)
        self.q.explanation = "Different DB source"
        self.assertEqual(self.quiz_display()["quiz_text_locale"], "uk")

    def test_quiz_correct_index_changed(self):
        self.tq["correct_index"] = 0
        self.assertEqual(self.quiz_display()["quiz_text_locale"], "uk")

    def test_quiz_options_incompatible(self):
        for options in (["First"], ["First", "Second", "Second"], ["B", "A", "C"]):
            self.tq["options"] = options
            self.assertEqual(self.quiz_display()["quiz_text_locale"], "uk")

    def test_duplicate_or_incomplete_ids(self):
        self.target["quizzes"].append(deepcopy(self.tq))
        self.assertEqual(self.quiz_display()["quiz_text_locale"], "uk")
        self.target["quizzes"] = []
        self.assertEqual(self.quiz_display()["quiz_text_locale"], "uk")

    def test_locale_path_invalid(self):
        self.assertEqual(self.quiz_display("../../en")["quiz_text_locale"], "uk")
        self.assertEqual(self.interview_display("uk")["interview_text_locale"], "uk")

    def test_interview_reviewed_preserves_metadata(self):
        result = self.interview_display()
        self.assertEqual(result["interview_text_locale"], "en")
        self.assertEqual(result["question"], "English question")
        self.assertEqual(result["model_answer"], "English answer")
        for key in ("id", "grade", "difficulty", "category", "company_type"):
            self.assertEqual(result[key], self.idisplay[key])

    def test_interview_draft_or_invalid_shape(self):
        self.ti["interview_translation_status"] = "draft"
        self.assertEqual(self.interview_display()["interview_text_locale"], "uk")
        self.ti["interview_translation_status"] = "reviewed"
        self.ti["key_points"] = []
        self.assertEqual(self.interview_display()["interview_text_locale"], "uk")
        self.ti["key_points"] = ["First"]
        self.ti["star_example"] = "Wrong shape"
        self.assertEqual(self.interview_display()["interview_text_locale"], "uk")

    def test_interview_metadata_and_db_source_stale(self):
        self.ti["difficulty"] = 2
        self.assertEqual(self.interview_display()["interview_text_locale"], "uk")
        self.ti["difficulty"] = 1
        self.idisplay["red_flags"] = ["Different DB source"]
        self.assertEqual(self.interview_display()["interview_text_locale"], "uk")

    def test_draft_does_not_read_canonical_source(self):
        self.tq["quiz_translation_status"] = "draft"
        with patch.object(service.locales, "_read", return_value=self.target) as read:
            self.assertEqual(self.quiz_display()["quiz_text_locale"], "uk")
            self.assertEqual(read.call_count, 1)
            self.assertEqual(read.call_args.args[0].parent.name, "en")
