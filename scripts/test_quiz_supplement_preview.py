"""Read-only quiz supplement adapter and preview regressions."""

import copy
import io
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

from review_translation_preview import inspect_quiz_supplement, report_quiz_supplements


class QuizSupplementTests(unittest.TestCase):
    def setUp(self):
        self.source = {
            "id": "example",
            "quizzes": [
                {"id": "quiz-a", "prompt": "Питання", "options": ["A", "B"], "correct_index": 0,
                 "explanation": "Пояснення", "difficulty": 2},
                {"id": "quiz-b", "prompt": "Питання 2", "options": ["C", "D"], "correct_index": 1,
                 "explanation": "Пояснення 2"},
            ],
        }

    def supplement(self, convention="display", count=2):
        rows = []
        for position, source in enumerate(self.source["quizzes"][:count], 1):
            row = {
                "id": source["id"], "source_quiz_position": position,
                "source_prompt": source["prompt"], "source_options": list(source["options"]),
                "source_explanation": source["explanation"], "correct_index": source["correct_index"],
                "prompt": "English question", "options": list(source["options"]),
                "explanation": "English explanation", "quiz_translation_status": "draft",
            }
            if convention == "canonical-difficulty":
                row["difficulty"] = source.get("difficulty")
            elif "difficulty" in source or convention == "questions":
                row["source_difficulty"] = source.get("difficulty")
            if convention in ("duplicated-index", "questions"):
                row["source_correct_index"] = source["correct_index"]
            if convention == "questions":
                row.update(source_lesson_id=None, editorial_note="Editorial context only")
            rows.append(row)
        return {"module_id": "example", "source_commit": "a" * 40, "source_locale": "uk",
                "target_locale": "en", "quizzes": rows}

    def inspect(self, supplement, format="quiz-display"):
        return inspect_quiz_supplement(self.source, supplement, "example", "en", format)

    def test_explicit_conventions_and_optional_source_difficulty(self):
        for convention, format in (
            ("display", "quiz-display"),
            ("duplicated-index", "quizzes"),
            ("canonical-difficulty", "quizzes"),
            ("questions", "quiz-questions"),
        ):
            with self.subTest(convention=convention):
                draft = self.supplement(convention)
                original = copy.deepcopy(draft)
                rows, warnings = self.inspect(draft, format)
                self.assertEqual(warnings, [])
                self.assertEqual([r[2] for r in rows], ["draft", "draft"])
                self.assertFalse(any(r[3] for r in rows), rows)
                self.assertEqual(draft, original)

    def test_partial_is_honest(self):
        rows, warnings = self.inspect(self.supplement(count=1))
        self.assertEqual(warnings, [])
        self.assertEqual([r[2] for r in rows], ["draft", "missing-translation"])
        rows, warnings = self.inspect(None)
        self.assertEqual(warnings, [])
        self.assertEqual([r[2] for r in rows], ["missing-translation"] * 2)

    def test_mismatched_answer_order_fields_and_status_rejected(self):
        draft = self.supplement()
        draft["quizzes"][0].update(
            source_prompt="Drift", source_options=["B", "A"], source_explanation="Drift",
            correct_index=True, source_difficulty=1, prompt="", quiz_translation_status="published",
            starter_code="not allowed",
        )
        rows, warnings = self.inspect(draft)
        self.assertTrue(any("convention" in x for x in warnings))
        problems = rows[0][3]
        for expected in ("unexpected fields", "source prompt", "ordered source options",
                         "source explanation", "correct_index", "difficulty", "translated prompt",
                         "translation_status"):
            self.assertTrue(any(expected in x for x in problems), problems)

    def test_duplicate_and_reordered_target_literal_options(self):
        draft = self.supplement()
        draft["quizzes"][0]["options"] = ["B", "A"]
        self.assertTrue(any("moved" in x for x in self.inspect(draft)[0][0][3]))
        draft["quizzes"][0]["options"] = ["A", "A"]
        self.assertTrue(any("duplicate translated" in x for x in self.inspect(draft)[0][0][3]))

    def test_reordered_unknown_duplicate_and_mixed_formats(self):
        draft = self.supplement()
        draft["quizzes"].reverse()
        self.assertTrue(any("source order" in x for x in self.inspect(draft)[1]))
        draft["quizzes"][0]["id"] = "unknown"
        self.assertTrue(any("unknown quiz IDs" in x for x in self.inspect(draft)[1]))
        draft["quizzes"] = [draft["quizzes"][1]] * 2
        self.assertTrue(any("duplicate quiz IDs" in x for x in self.inspect(draft)[1]))
        mixed = self.supplement("duplicated-index")
        mixed["quizzes"][1] = self.supplement("canonical-difficulty")["quizzes"][1]
        self.assertTrue(any("mixes distinct" in x for x in self.inspect(mixed, "quizzes")[1]))

    def test_missing_difficulty_when_source_has_it_fails(self):
        draft = self.supplement()
        del draft["quizzes"][0]["source_difficulty"]
        self.assertTrue(any("difficulty" in x for x in self.inspect(draft)[0][0][3]))

    def test_report_does_not_guess_between_files(self):
        root = Path("/source")
        drafts = Path("/drafts")
        source_path = root / "example.yaml"
        target = drafts / "example-quiz-display.en.yaml"
        alternative = drafts / "example-quizzes.en.yaml"

        def paths(directory, _pattern):
            return [source_path] if directory == root else [target, alternative]

        output = io.StringIO()
        with (
            patch.object(Path, "glob", paths),
            patch.object(Path, "is_file", lambda path: path == source_path),
            patch("review_translation_preview.read_module", return_value=(self.source, None)),
            patch("review_translation_preview.read_task_supplement", side_effect=AssertionError("no guessing")),
            redirect_stdout(output),
        ):
            self.assertEqual(report_quiz_supplements(root, drafts, "en", "example", None, False), 1)
        self.assertIn("multiple quiz supplement", output.getvalue())
        self.assertIn("coverage 0/2", output.getvalue())

    def test_report_preview_shows_only_expected_prose_and_answer_index(self):
        root = Path("/source")
        drafts = Path("/drafts")
        source_path = root / "example.yaml"
        target = drafts / "example-quiz-display.en.yaml"

        def paths(directory, _pattern):
            return [source_path] if directory == root else [target]

        output = io.StringIO()
        with (
            patch.object(Path, "glob", paths),
            patch.object(Path, "is_file", lambda path: path == source_path),
            patch("review_translation_preview.read_module", return_value=(self.source, None)),
            patch("review_translation_preview.read_task_supplement", return_value=(self.supplement(count=1), None)),
            redirect_stdout(output),
        ):
            self.assertEqual(report_quiz_supplements(root, drafts, "en", "example", "quiz-a", True), 0)
        result = output.getvalue()
        self.assertIn("coverage 1/2", result)
        self.assertIn("English question", result)
        self.assertIn("Canonical answer index (zero-based): 0", result)
        self.assertIn("translation option 0", result)
        self.assertIn("No files changed", result)


if __name__ == "__main__":
    unittest.main()
