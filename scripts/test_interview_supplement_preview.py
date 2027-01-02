"""Read-only interview supplement adapter and preview regressions."""

import copy
import hashlib
import io
import json
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

from review_translation_preview import (
    _interview_candidates,
    inspect_interview_supplement,
    report_interview_supplements,
)


class InterviewSupplementTests(unittest.TestCase):
    def setUp(self):
        self.source = {
            "id": "example",
            "interview_questions": [
                {
                    "id": "iq-a", "category": "Core", "difficulty": 1, "grade": "Junior",
                    "company_type": "Product", "question": "Питання", "model_answer": "Еталон",
                    "key_points": ["A", "B"], "red_flags": ["C"],
                    "star_example": {"situation": "Ситуація", "task": "Задача",
                                     "action": "Дія", "result": "Результат"},
                },
                {
                    "id": "iq-b", "difficulty": 2, "grade": "Junior", "question": "Питання 2",
                    "model_answer": "Еталон 2", "key_points": ["D"], "red_flags": [],
                },
            ],
        }

    def supplement(self, adapter="explicit", count=2):
        rows = []
        for position, source in enumerate(self.source["interview_questions"][:count], 1):
            row = {
                "id": source["id"], "source_interview_position": position,
                "question": "English question", "model_answer": "English model answer",
                "key_points": list(source["key_points"]), "red_flags": list(source["red_flags"]),
                "star_example": ({key: "Illustrative " + key for key in source["star_example"]}
                                 if source.get("star_example") else None),
                "interview_translation_status": "draft",
            }
            if adapter == "full-record":
                row["source_record"] = copy.deepcopy(source)
            elif adapter == "digest":
                row["source_question_position"] = row.pop("source_interview_position")
                raw = json.dumps(source, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
                row["source_record_sha256"] = hashlib.sha256(raw.encode()).hexdigest()
                for key in ("question", "key_points", "red_flags", "star_example"):
                    row[f"source_{key}"] = copy.deepcopy(source.get(key))
                for key in ("category", "difficulty", "grade", "company_type"):
                    if key in source:
                        row[key] = source[key]
            elif adapter == "explicit":
                for key, value in source.items():
                    if key != "id":
                        row[f"source_{key}"] = copy.deepcopy(value)
            elif adapter == "grouped":
                for key in (
                    "category", "difficulty", "grade", "company_type", "lesson_id",
                    "question", "model_answer", "key_points", "red_flags", "star_example",
                ):
                    row[f"source_{key}"] = copy.deepcopy(source.get(key))
                row.update(
                    category_display="Core" if source.get("category") else None,
                    company_type_display="Product" if source.get("company_type") else None,
                    star_example_kind="illustrative_source_scenario" if source.get("star_example") else None,
                    editorial_note="Editorial context only",
                )
            rows.append(row)
        draft = {"module_id": "example", "source_commit": "a" * 40, "source_locale": "uk",
                 "target_locale": "en", "interview_questions": rows}
        if adapter == "digest":
            draft["source_path"] = "apps/api/app/content/modules/example.yaml"
        return draft

    def inspect(self, supplement, adapter="explicit"):
        return inspect_interview_supplement(self.source, supplement, "example", "en", adapter)

    def test_all_four_exact_adapters_and_absent_metadata(self):
        for adapter in ("full-record", "digest", "explicit", "grouped"):
            with self.subTest(adapter=adapter):
                draft = self.supplement(adapter)
                initial = copy.deepcopy(draft)
                rows, warnings = self.inspect(draft, adapter)
                self.assertEqual(warnings, [])
                self.assertEqual([r[2] for r in rows], ["draft", "draft"])
                self.assertFalse(any(r[3] for r in rows), rows)
                self.assertEqual(draft, initial)

    def test_partial_and_absent_supplements(self):
        rows, warnings = self.inspect(self.supplement(count=1))
        self.assertEqual(warnings, [])
        self.assertEqual([r[2] for r in rows], ["draft", "missing-translation"])
        rows, warnings = self.inspect(None)
        self.assertEqual(warnings, [])
        self.assertEqual([r[2] for r in rows], ["missing-translation"] * 2)

    def test_drift_extra_fields_draft_only_and_star_order(self):
        draft = self.supplement()
        row = draft["interview_questions"][0]
        row.update(source_model_answer="drift", source_difficulty=True, source_interview_position=2,
                   key_points=["B", "A"], red_flags=[], question="", score=100,
                   interview_translation_status="reviewed")
        row["star_example"] = dict(reversed(list(row["star_example"].items())))
        problems = self.inspect(draft)[0][0][3]
        for expected in ("source model_answer", "source difficulty", "position", "key_points",
                         "red_flags", "question", "unexpected fields", "draft-only", "STAR"):
            self.assertTrue(any(expected in item for item in problems), problems)

    def test_full_record_and_digest_detect_answer_drift(self):
        draft = self.supplement("full-record")
        draft["interview_questions"][0]["source_record"]["model_answer"] = "changed"
        self.assertTrue(any("full canonical" in x for x in self.inspect(draft, "full-record")[0][0][3]))
        draft = self.supplement("digest")
        self.source["interview_questions"][0]["model_answer"] = "changed"
        self.assertTrue(any("SHA-256" in x for x in self.inspect(draft, "digest")[0][0][3]))
        draft["source_path"] = "../../unrelated.yaml"
        self.assertTrue(any("never followed" in x for x in self.inspect(draft, "digest")[1]))

    def test_unknown_reordered_duplicate_rows(self):
        draft = self.supplement()
        draft["interview_questions"].reverse()
        self.assertTrue(any("source order" in x for x in self.inspect(draft)[1]))
        draft["interview_questions"][0]["id"] = "unknown"
        self.assertTrue(any("unknown interview IDs" in x for x in self.inspect(draft)[1]))
        draft["interview_questions"] = [draft["interview_questions"][1]] * 2
        self.assertTrue(any("duplicate interview IDs" in x for x in self.inspect(draft)[1]))

    def test_grouped_filename_and_duplicate_modules(self):
        root = Path("/drafts")
        path = root / "example-interview-bank.en.yaml"
        draft = self.supplement("grouped")
        grouped = {k: draft[k] for k in ("source_commit", "source_locale", "target_locale")}
        grouped["modules"] = [{"module_id": "example", "interview_questions": draft["interview_questions"]}]
        with patch.object(Path, "glob", return_value=[path]), patch(
            "review_translation_preview.read_task_supplement", return_value=(grouped, None)
        ):
            candidates, warnings = _interview_candidates(root, "en")
            self.assertEqual(warnings, [])
            self.assertEqual(candidates["example"][0], (draft, "grouped"))
            grouped["modules"] *= 2
            candidates, warnings = _interview_candidates(root, "en")
            self.assertEqual(candidates, {})
            self.assertTrue(any("duplicate" in x for x in warnings))

    def test_preview_reports_coverage_and_ignores_hidden_scoring(self):
        root = Path("/source")
        drafts = Path("/drafts")
        source_path = root / "example.yaml"
        target = drafts / "example-interview-display.en.yaml"
        draft = self.supplement(count=1)
        draft["interview_questions"][0]["score"] = "HIDDEN_SCORE_VALUE"

        def paths(directory, _pattern):
            return [source_path] if directory == root else [target]

        output = io.StringIO()
        with (
            patch.object(Path, "glob", paths),
            patch.object(Path, "is_file", lambda path: path == source_path),
            patch("review_translation_preview.read_module", return_value=(self.source, None)),
            patch("review_translation_preview.read_task_supplement", return_value=(draft, None)),
            redirect_stdout(output),
        ):
            self.assertEqual(report_interview_supplements(root, drafts, "en", "example", "iq-a", True), 1)
        text = output.getvalue()
        self.assertIn("coverage 1/2", text)
        self.assertIn("English model answer", text)
        self.assertIn("illustrative source example, not learner evidence", text)
        self.assertIn("No files changed", text)
        self.assertNotIn("HIDDEN_SCORE_VALUE", text)


if __name__ == "__main__":
    unittest.main()
