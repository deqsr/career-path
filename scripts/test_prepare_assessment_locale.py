"""Read-only candidate preparation; fixture adapters and marker safety."""

import copy
import hashlib
import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch

import test_interview_supplement_preview as interview_fixtures
import test_quiz_supplement_preview as quiz_fixtures
import yaml
from prepare_assessment_locale import CandidateError, build_candidate, main, prepare_candidate


class AssessmentCandidateTests(unittest.TestCase):
    def quiz(self):
        fixture = quiz_fixtures.QuizSupplementTests()
        fixture.setUp()
        return fixture

    def interview(self):
        fixture = interview_fixtures.InterviewSupplementTests()
        fixture.setUp()
        return fixture

    def test_quiz_exact_source_digest_and_draft(self):
        fixture = self.quiz()
        source = fixture.source
        supplement = fixture.supplement()
        before = copy.deepcopy((source, supplement))
        position, row = build_candidate(source, supplement, "example", "en", "quiz-a", "quiz", "quiz-display")
        original = source["quizzes"][0]
        digest = hashlib.sha256(json.dumps(original, sort_keys=True, ensure_ascii=False,
                                           separators=(",", ":")).encode("utf-8")).hexdigest()
        self.assertEqual(position, 1)
        self.assertEqual(row["source_record_sha256"], digest)
        self.assertEqual(row["correct_index"], original["correct_index"])
        self.assertEqual(row["difficulty"], original["difficulty"])
        self.assertEqual(row["quiz_translation_status"], "draft")
        self.assertEqual(row["prompt"], "English question")
        self.assertEqual((source, supplement), before)

    def test_interview_all_adapters_preserve_shape_and_marker(self):
        fixture = self.interview()
        for adapter in ("explicit", "digest", "full-record", "grouped"):
            with self.subTest(adapter=adapter):
                position, row = build_candidate(
                    fixture.source, fixture.supplement(adapter), "example", "en", "iq-a", "interview", adapter,
                )
                self.assertEqual(position, 1)
                self.assertEqual(row["interview_translation_status"], "draft")
                self.assertEqual(row["difficulty"], 1)
                self.assertEqual(list(row["star_example"]), list(fixture.source["interview_questions"][0]["star_example"]))
                self.assertEqual(row["model_answer"], "English model answer")

    def test_drift_and_malformed_answer_mapping_fail_closed(self):
        fixture = self.quiz()
        supplement = fixture.supplement()
        supplement["quizzes"][0]["correct_index"] = 1
        with self.assertRaises(CandidateError):
            build_candidate(fixture.source, supplement, "example", "en", "quiz-a", "quiz", "quiz-display")

    def test_missing_or_reviewed_row_never_emits_candidate(self):
        fixture = self.quiz()
        for supplement, item in ((fixture.supplement(count=1), "quiz-b"),
                                 (fixture.supplement(), "does-not-exist")):
            with self.subTest(item=item), self.assertRaises(CandidateError):
                build_candidate(fixture.source, supplement, "example", "en", item, "quiz", "quiz-display")
        reviewed = fixture.supplement()
        reviewed["quizzes"][0]["quiz_translation_status"] = "reviewed"
        with self.assertRaises(CandidateError):
            build_candidate(fixture.source, reviewed, "example", "en", "quiz-a", "quiz", "quiz-display")

    def test_unrelated_malformed_row_is_not_ignored(self):
        fixture = self.quiz()
        supplement = fixture.supplement()
        supplement["quizzes"][1]["source_prompt"] = "stale"
        with self.assertRaises(CandidateError):
            build_candidate(fixture.source, supplement, "example", "en", "quiz-a", "quiz", "quiz-display")

    def test_prepare_exact_file_selection_and_no_ambiguous_candidates(self):
        fixture = self.quiz()
        root = Path("/fictional/modules")
        drafts = Path("/fictional/drafts")
        path = drafts / "example-quiz-display.en.yaml"
        with patch("prepare_assessment_locale.read_task_supplement",
                   side_effect=[(fixture.source, None), (fixture.supplement(), None)]), patch.object(
            Path, "glob", return_value=[path],
        ):
            position, row = prepare_candidate(root, drafts, "example", "en", "quiz-a", "quiz")
            self.assertEqual(position, 1)
            self.assertEqual(row["quiz_translation_status"], "draft")
        with patch("prepare_assessment_locale.read_task_supplement",
                   return_value=(fixture.source, None)), patch.object(
            Path, "glob", return_value=[path, drafts / "example-quizzes.en.yaml"],
        ), self.assertRaises(CandidateError):
            prepare_candidate(root, drafts, "example", "en", "quiz-a", "quiz")

    def test_cli_stdout_is_yaml_draft_and_errors_have_no_candidate(self):
        row = {"id": "quiz-a", "quiz_translation_status": "draft", "source_record_sha256": "f" * 64}
        argv = ["prepare_assessment_locale.py", "--module", "example", "--quiz", "quiz-a"]
        out, err = io.StringIO(), io.StringIO()
        with patch("sys.argv", argv), patch("prepare_assessment_locale.prepare_candidate",
                   return_value=(1, row)), redirect_stdout(out), redirect_stderr(err):
            self.assertEqual(main(), 0)
        self.assertEqual(yaml.safe_load(out.getvalue()), [row])
        self.assertIn("NOT approved", err.getvalue())
        out, err = io.StringIO(), io.StringIO()
        with patch("sys.argv", argv), patch("prepare_assessment_locale.prepare_candidate",
                   side_effect=CandidateError("source changed")), redirect_stdout(out), redirect_stderr(err):
            self.assertEqual(main(), 1)
        self.assertEqual(out.getvalue(), "")
        self.assertIn("source changed", err.getvalue())
