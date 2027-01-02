"""Synthetic regression checks for the read-only translation review preview."""

import copy
import io
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import yaml

from review_translation_preview import (
    canonical_field_differences,
    inspect_module,
    inspect_module_metadata,
    lesson_review_receipt,
    lesson_source_sha256,
    main,
    read_module,
    report,
    report_module_metadata,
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

    def test_non_prose_types_and_nested_field_paths(self):
        original, translated = self.source["lessons"][0], self.target["lessons"][0]
        original["sequence"], translated["sequence"] = 1, True  # Python equality would miss this
        original["steps"][0]["micro_task"] = {
            "attempts": 1, "expected": [1], "remove": "SOURCE-ONLY-VALUE"
        }
        translated["steps"][0]["micro_task"] = {
            "attempts": True, "expected": [1.0], "extra": "TRANSLATED-ONLY-VALUE"
        }
        original["steps"][0]["code_example"] = "SOURCE-CODE-FIXTURE"
        translated["steps"][0]["code_example"] = "TRANSLATED-CODE-FIXTURE"
        rows, module_warnings = inspect_module(self.source, self.target, "example")
        self.assertEqual(module_warnings, [])
        self.assertEqual(rows[0][2], "draft")
        text = "\n".join(rows[0][3])
        for expected in (
            "lesson.sequence (type differs: int → bool)",
            "step[1].micro_task.attempts (type differs: int → bool)",
            "step[1].micro_task.expected[0] (type differs: int → float)",
            "step[1].micro_task.remove (missing in translation)",
            "step[1].micro_task.extra (unexpected in translation)",
            "step[1].code_example (value differs)",
        ):
            self.assertIn(expected, text)
        for value in ("SOURCE-ONLY-VALUE", "TRANSLATED-ONLY-VALUE", "SOURCE-CODE-FIXTURE", "TRANSLATED-CODE-FIXTURE"):
            self.assertNotIn(value, text)

    def test_canonical_path_reporting_bounded_and_escaped(self):
        source = {f"field_{i:02}": "SECRET-ORIGINAL" for i in range(20)}
        target = {key: "SECRET-CHANGED" for key in source}
        paths = canonical_field_differences(source, target, "lesson")
        self.assertEqual(len(paths), 9)  # eight details and the explicit bound notice
        self.assertIn("further mismatches may exist", paths[-1])
        self.assertNotIn("SECRET-", "\n".join(paths))
        escaped = canonical_field_differences({"bad\x1bkey": 1}, {"bad\x1bkey": 2}, "lesson")
        self.assertIn(r"\u001b", escaped[0])
        self.assertNotIn("\x1b", escaped[0])
        self.assertTrue(canonical_field_differences({1: "x"}, {1: "x"}, "lesson"))
        self.assertTrue(canonical_field_differences(float("nan"), float("nan"), "lesson"))

    def test_equal_valid_fields_and_recursive_alias_bound(self):
        value = {"flag": True, "count": 1, "ratio": 1.0, "list": [None, "x"]}
        self.assertEqual(canonical_field_differences(value, copy.deepcopy(value), "lesson"), [])
        left, right = {}, {}
        left["recursive"], right["recursive"] = left, right
        paths = canonical_field_differences(left, right, "lesson")
        self.assertTrue(any("comparison bound exceeded" in path for path in paths), paths)

    def test_reviewed_requires_current_source_fingerprint(self):
        item = self.target["lessons"][0]
        item["translation_status"] = "reviewed"
        self.assertTrue(inspect_module(self.source, self.target, "example")[0][0][3])
        item["source_record_sha256"] = lesson_source_sha256(self.source["lessons"][0])
        self.assertEqual(inspect_module(self.source, self.target, "example")[0][0][3], [])
        self.source["lessons"][0]["steps"][0]["content"] = "New canonical prose"
        self.assertTrue(inspect_module(self.source, self.target, "example")[0][0][3])

    def test_receipt_binds_exact_candidate_and_source_not_approval_marker(self):
        source, candidate = self.source["lessons"][0], self.target["lessons"][0]
        receipt = lesson_review_receipt("en", "example", source, candidate)
        self.assertRegex(receipt, r"^[0-9a-f]{64}$")
        reviewed = copy.deepcopy(candidate)
        reviewed.update(translation_status="reviewed", source_record_sha256=lesson_source_sha256(source))
        self.assertEqual(receipt, lesson_review_receipt("en", "example", source, reviewed))
        self.assertEqual(receipt, lesson_review_receipt("en", "example", source, dict(reversed(list(reviewed.items())))))
        self.assertNotEqual(receipt, lesson_review_receipt("pt-br", "example", source, candidate))
        self.assertNotEqual(receipt, lesson_review_receipt("en", "other", source, candidate))
        for field in ("title", "outcome", "steps"):
            changed = copy.deepcopy(candidate)
            if field == "steps":
                changed["steps"][0]["content"] += " Changed candidate text."
            else:
                changed[field] += " Changed candidate text."
            self.assertNotEqual(receipt, lesson_review_receipt("en", "example", source, changed))
        revised_source = copy.deepcopy(source)
        revised_source["title"] += " Changed source text."
        self.assertNotEqual(receipt, lesson_review_receipt("en", "example", revised_source, candidate))
        self.assertIsNone(lesson_review_receipt("en", "example", source, None))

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


class TranslationReviewBatchTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "en").mkdir()
        self.source = {"id": "example", "lessons": [
            {"id": f"lesson-{letter}", "title": f"CANONICAL_PROSE_{letter}",
             "outcome": f"Outcome {letter}", "steps": []}
            for letter in "abcd"
        ]}
        self.target = copy.deepcopy(self.source)
        for row in self.target["lessons"]:
            row["translation_status"] = "draft"
            row["title"] = "Translated title " + row["id"]
        self.mark_reviewed("lesson-a")
        self.mark_reviewed("lesson-c")
        self.target["lessons"][2]["source_record_sha256"] = "stale"
        self.write()

    def mark_reviewed(self, lesson_id):
        original = next(row for row in self.source["lessons"] if row["id"] == lesson_id)
        translated = next(row for row in self.target["lessons"] if row["id"] == lesson_id)
        translated.update(translation_status="reviewed", source_record_sha256=lesson_source_sha256(original))

    def write(self):
        (self.root / "example.yaml").write_text(yaml.safe_dump(self.source), encoding="utf-8")
        (self.root / "en/example.yaml").write_text(yaml.safe_dump(self.target), encoding="utf-8")

    def batch(self, after=None, limit=1):
        before = {path: path.read_bytes() for path in self.root.rglob("*.yaml")}
        output = io.StringIO()
        with redirect_stdout(output):
            result = report(self.root, "en", None, None, True, review_batch=limit, after=after)
        self.assertEqual(before, {path: path.read_bytes() for path in self.root.rglob("*.yaml")})
        return result, output.getvalue()

    def test_pending_batch_keeps_warnings_outside_the_visible_prose(self):
        result, text = self.batch()
        self.assertEqual(result, 1)  # stale reviewed record must still fail the full scan
        self.assertIn("draft=2, reviewed=2", text)
        self.assertIn("Pending human review or structural re-check (3)", text)
        self.assertIn("Review batch: 1 of 3", text)
        self.assertIn("CANONICAL_PROSE_b", text)
        for marker in ("CANONICAL_PROSE_a", "CANONICAL_PROSE_c", "CANONICAL_PROSE_d"):
            self.assertNotIn(marker, text)
        self.assertIn("WARNING example/lesson-c: source_record_sha256", text)
        self.assertIn("Next batch cursor: --after example/lesson-b", text)

    def test_batch_reports_typed_mismatch_outside_visible_records(self):
        original = self.source["lessons"][2]
        translated = self.target["lessons"][2]
        original["sequence"] = translated["sequence"] = 3
        self.mark_reviewed("lesson-c")
        translated["sequence"] = 3.0  # same Python value; different canonical type
        self.write()
        result, text = self.batch()
        self.assertEqual(result, 1)
        self.assertIn("WARNING example/lesson-c:", text)
        self.assertIn("lesson.sequence (type differs: int → float)", text)
        self.assertNotIn("CANONICAL_PROSE_c", text)

    def test_cursor_remains_anchored_when_previous_draft_becomes_reviewed(self):
        self.mark_reviewed("lesson-b")
        self.write()
        result, text = self.batch(after="example/lesson-b")
        self.assertEqual(result, 1)
        self.assertIn("Review batch: 1 of 2", text)
        self.assertIn("CANONICAL_PROSE_c", text)
        self.assertNotIn("CANONICAL_PROSE_b", text)
        self.assertIn("Next batch cursor: --after example/lesson-c", text)
        result, text = self.batch(after="example/lesson-c")
        self.assertEqual(result, 1)  # warning before cursor remains a blocker
        self.assertIn("CANONICAL_PROSE_d", text)
        self.assertIn("WARNING example/lesson-c:", text)
        self.assertIn("No more pending records", text)
        self.assertNotIn("Next batch cursor", text)

    def test_invalid_cursor_and_no_pending_are_explicit(self):
        result, text = self.batch(after="example/nonexistent")
        self.assertEqual(result, 1)
        self.assertIn("No matching batch cursor", text)
        self.assertNotIn("CANONICAL_PROSE_", text)
        for letter in "abcd":
            self.mark_reviewed(f"lesson-{letter}")
        self.write()
        result, text = self.batch()
        self.assertEqual(result, 0)
        self.assertIn("Pending human review or structural re-check (0)", text)
        self.assertIn("Review batch: 0 of 0", text)
        self.assertNotIn("CANONICAL_PROSE_", text)
        self.assertIn("Markers are not approval", text)
        result, text = self.batch(after="example/nonexistent")
        self.assertEqual(result, 1)
        self.assertIn("Structural warnings: 0", text)

    def test_receipt_check_is_read_only_and_rejects_target_drift(self):
        source, target = self.source["lessons"][1], self.target["lessons"][1]
        expected = lesson_review_receipt("en", "example", source, target)
        source_hash = lesson_source_sha256(source)

        def check(digest=expected):
            before = {path: path.read_bytes() for path in self.root.rglob("*.yaml")}
            output = io.StringIO()
            with redirect_stdout(output):
                result = report(self.root, "en", "example", "lesson-b", False,
                                expect_review_receipt=digest)
            self.assertEqual(before, {path: path.read_bytes() for path in self.root.rglob("*.yaml")})
            return result, output.getvalue()

        result, output = check()
        self.assertEqual(result, 0)
        self.assertIn(f"Review receipt: {expected}", output)
        self.assertIn("Review receipt matched", output)
        self.mark_reviewed("lesson-b")
        self.write()
        self.assertEqual(check()[0], 0)  # approval markers alone do not change reviewed content

        target["title"] += " altered after review"
        self.write()
        self.assertEqual(lesson_source_sha256(source), source_hash)
        result, output = check()
        self.assertEqual(result, 1)
        self.assertIn("Review receipt did not match", output)
        self.assertIn("Structural warnings: 0", output)  # source-only validation still passes

        target["title"] = ""
        self.write()
        fresh = lesson_review_receipt("en", "example", source, target)
        result, output = check(fresh)
        self.assertEqual(result, 1)  # a digest cannot grant approval or waive structural errors
        self.assertIn("Review receipt: <unavailable>", output)
        self.assertIn("Review receipt did not match", output)

    def test_receipt_batch_is_bounded_and_uses_same_exact_record(self):
        source, candidate = self.source["lessons"][1], self.target["lessons"][1]
        expected = lesson_review_receipt("en", "example", source, candidate)
        _, text = self.batch()
        self.assertIn(f"Review receipt: {expected}", text)
        self.assertEqual(text.count("Review receipt:"), 1)

    def test_cli_bounds_and_mode_conflicts(self):
        for args in (["--review-batch", "0"], ["--review-batch", "21"],
                     ["--after", "example/lesson-b"], ["--review-batch", "1", "--metadata"],
                     ["--review-batch", "1", "--lesson", "lesson-b"],
                     ["--expect-review-receipt", "a" * 64],
                     ["--module", "example", "--expect-review-receipt", "a" * 64],
                     ["--module", "example", "--task", "task-a", "--expect-review-receipt", "a" * 64],
                     ["--module", "example", "--lesson", "lesson-b", "--expect-review-receipt", "wrong"]):
            with (self.subTest(args=args), patch("sys.argv", ["preview", *args]),
                  patch("sys.stderr", io.StringIO()), self.assertRaises(SystemExit) as stopped):
                main()
            self.assertEqual(stopped.exception.code, 2)


class ModuleMetadataPreviewTests(unittest.TestCase):
    def setUp(self):
        self.sources = {
            "first": {"id": "first", "sequence": 1, "prerequisites": [],
                      "title": "Назва", "summary": "Опис", "lessons": ["PRIVATE_NONPROSE"]},
            "second": {"id": "second", "sequence": 2, "prerequisites": ["first"],
                       "title": "Наступна", "summary": "Текст"},
        }
        self.supplement = {
            "source_commit": "a" * 40, "source_locale": "uk", "target_locale": "en",
            "modules": [
                {"id": source["id"], "sequence": source["sequence"],
                 "prerequisites": copy.deepcopy(source["prerequisites"]),
                 "source_title": source["title"], "source_summary": source["summary"],
                 "title": "English title", "summary": "English summary",
                 "module_translation_status": "draft"}
                for source in self.sources.values()
            ],
        }

    def inspect(self):
        return inspect_module_metadata(self.sources, self.supplement, "en")

    def report(self, module=None, prose=False):
        root = Path("/synthetic-canonical")
        drafts = Path("/synthetic-drafts")
        output = io.StringIO()
        source_paths = [root / f"{slug}.yaml" for slug in reversed(self.sources)]

        def read(path):
            if path == drafts / "module-metadata.en.yaml":
                return self.supplement, None
            return self.sources[path.stem], None

        with (
            patch.object(Path, "glob", return_value=source_paths),
            patch("review_translation_preview.read_module", side_effect=read),
            redirect_stdout(output),
        ):
            result = report_module_metadata(root, drafts, "en", module, prose)
        return result, output.getvalue()

    def test_valid_complete_draft_and_filtered_prose_without_mutation(self):
        source_before = copy.deepcopy(self.sources)
        target_before = copy.deepcopy(self.supplement)
        rows, warnings = self.inspect()
        self.assertEqual(warnings, [])
        self.assertEqual([row[2:] for row in rows], [("draft", []), ("draft", [])])
        result, output = self.report("second", True)
        self.assertEqual(result, 0)
        self.assertIn("second: draft", output)
        self.assertNotIn("first: draft", output)
        self.assertIn("Наступна", output)
        self.assertIn("English summary", output)
        self.assertNotIn("PRIVATE_NONPROSE", output)
        self.assertIn("draft=2", output)
        self.assertIn("Pending human review: 2", output)
        self.assertEqual((self.sources, self.supplement), (source_before, target_before))

    def test_module_filter_never_hides_drift_elsewhere(self):
        self.supplement["modules"][0]["source_summary"] = "Stale"
        result, output = self.report("second", True)
        self.assertEqual(result, 1)
        self.assertIn("WARNING first: recorded source summary differs", output)

    def test_invalid_rows_are_not_editorially_eligible(self):
        valid = copy.deepcopy(self.supplement)
        for patch_fields in (
            {"sequence": True}, {"prerequisites": ["second"]}, {"source_title": "Stale"},
            {"source_summary": "Stale"}, {"title": ""}, {"summary": "Опис"},
            {"module_translation_status": "reviewed"}, {"module_translation_status": "published"},
            {"lessons": []}, {"module_translation_status": None},
        ):
            with self.subTest(fields=patch_fields):
                self.supplement = copy.deepcopy(valid)
                self.supplement["modules"][0].update(patch_fields)
                rows, _ = self.inspect()
                self.assertTrue(rows[0][3])
                self.assertEqual(self.report()[0], 1)

    def test_reject_missing_unknown_duplicate_or_reordered_module(self):
        valid = copy.deepcopy(self.supplement["modules"])
        for rows in (
            valid[:1], list(reversed(valid)), valid + [valid[0]],
            valid + [{**valid[0], "id": "unknown"}], [{"id": []}],
        ):
            with self.subTest(rows=rows):
                self.supplement["modules"] = rows
                self.assertTrue(self.inspect()[1])
                self.assertEqual(self.report()[0], 1)

    def test_reject_wrong_provenance_locale_and_root_fields(self):
        valid = copy.deepcopy(self.supplement)
        for patch_fields in (
            {"source_commit": "not-a-sha"}, {"source_locale": "en"}, {"target_locale": "uk"},
            {"translation_status": "reviewed"},
        ):
            with self.subTest(fields=patch_fields):
                self.supplement = {**valid, **patch_fields}
                self.assertTrue(self.inspect()[1])
                self.assertEqual(self.report()[0], 1)

    def test_malformed_canonical_metadata_fails_closed(self):
        valid = copy.deepcopy(self.sources)
        for patch_fields in (
            {"id": "wrong"}, {"sequence": True}, {"sequence": 2},
            {"prerequisites": [["second"]]}, {"prerequisites": ["unknown"]},
        ):
            with self.subTest(fields=patch_fields):
                self.sources = copy.deepcopy(valid)
                self.sources["first"].update(patch_fields)
                self.assertEqual(self.report()[0], 1)

    def test_cli_validates_current_existing_metadata(self):
        root = Path(__file__).resolve().parents[1]
        output = io.StringIO()
        with redirect_stdout(output):
            result = report_module_metadata(
                root / "apps/api/app/content/modules", root / "docs/localization-drafts",
                "en", None, False,
            )
        self.assertEqual(result, 0, output.getvalue())
        count = len(list((root / "apps/api/app/content/modules").glob("*.yaml")))
        self.assertGreater(count, 0)
        self.assertIn(f"draft={count}", output.getvalue())
        self.assertIn(f"Pending human review: {count}. Structural warnings: 0", output.getvalue())

    def test_metadata_cli_dispatch_and_mode_conflicts(self):
        with (
            patch("sys.argv", ["preview", "--metadata", "--module", "first", "--show-prose"]),
            patch("review_translation_preview.report_module_metadata", return_value=7) as preview,
        ):
            self.assertEqual(main(), 7)
        self.assertEqual(preview.call_args.args[2:], ("en", "first", True))
        for mode in (["--lesson", "lesson-a"], ["--tasks"], ["--quizzes"], ["--interviews"]):
            with (
                self.subTest(mode=mode),
                patch("sys.argv", ["preview", "--metadata", *mode]),
                patch("sys.stderr", io.StringIO()),
                self.assertRaises(SystemExit),
            ):
                main()

if __name__ == "__main__":
    unittest.main()
