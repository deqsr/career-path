"""Synthetic-only tests, no real cohort data or runtime services."""

import copy
import io
import json
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

from pilot_checkpoint_receipt import RecordError, main, summarize, synthetic_example


class PilotReceiptTests(unittest.TestCase):
    def test_synthetic_accounting_separates_record_status_and_verified_denominator(self):
        fixture = synthetic_example()
        before = copy.deepcopy(fixture)
        receipt = summarize(fixture, synthetic=True)
        self.assertEqual(fixture, before)
        self.assertEqual(receipt["source"], "synthetic_example_not_pilot_evidence")
        self.assertEqual(receipt["participants"], {"planned": 4, "opted_in": 4, "withdrawn": 1, "active": 3})
        week, three_weeks = receipt["checkpoints"]
        self.assertEqual((week["observed_attempts"], week["due_missing_record"], week["not_due_no_record"]), (2, 1, 0))
        self.assertEqual(week["independent_verified_outcomes"], {"correct": 1, "partial": 0, "incorrect": 0, "denominator": 1})
        self.assertEqual(week["outcomes"]["self_check"], 1)
        self.assertEqual(week["unseen_variant_reported"], {"yes": 1, "unknown": 1})
        self.assertEqual(week["recorded_elapsed_gap_hours"], {"168_to_under_504h": 1, "unknown": 1})
        self.assertEqual((three_weeks["recorded_not_observed"], three_weeks["not_due_no_record"], three_weeks["observed_attempts"]), (1, 2, 0))
        self.assertEqual(three_weeks["independent_verified_outcomes"]["denominator"], 0)
        self.assertNotIn("P01", json.dumps(receipt))

    def test_all_unverified_attempt_kinds_are_outside_independent_denominator(self):
        fixture = synthetic_example()
        for outcome in ("assisted", "self_check", "pending", "technical", "skip", "unverified"):
            fixture["observations"][0]["outcome"] = outcome
            with self.subTest(outcome=outcome):
                self.assertEqual(summarize(fixture)["checkpoints"][0]["independent_verified_outcomes"]["denominator"], 0)

    def test_reject_duplicate_rows_unknown_codes_and_impossible_timing(self):
        for updates in ({"code": "P99"}, {"actual_day": 23}, {"actual_day": -1}, {"planned_day": 8},
                        {"gap_hours": 500}, {"gap_hours": -1}, {"gap_hours": float("nan")},
                        {"gap_hours": True}, {"gap_hours": 10**400}, {"outcome": "correct"}):
            fixture = synthetic_example()
            fixture["observations"][0].update(updates)
            with self.subTest(updates=updates), self.assertRaises(RecordError):
                summarize(fixture)
        fixture = synthetic_example()
        fixture["observations"].append(copy.deepcopy(fixture["observations"][0]))
        with self.assertRaisesRegex(RecordError, "duplicate participant/checkpoint"):
            summarize(fixture)

    def test_not_observed_requires_reason_and_no_fabricated_gap(self):
        for update in ({"missing_reason": None}, {"gap_hours": 504}, {"unseen_variant": "yes"}):
            fixture = synthetic_example()
            fixture["observations"][1].update(update)
            with self.assertRaises(RecordError):
                summarize(fixture)

    def test_reject_extra_content_and_non_pseudonymous_code_without_echo(self):
        for update in ({"email": "PRIVATE@example.invalid"}, {"code": "PRIVATE@example.invalid"}):
            fixture = synthetic_example()
            fixture["participants"][0].update(update)
            with self.assertRaises(RecordError) as error:
                summarize(fixture)
            self.assertNotIn("PRIVATE", str(error.exception))
        fixture = synthetic_example()
        fixture["observations"][0]["answer"] = "PRIVATE_ANSWER"
        with self.assertRaises(RecordError) as error:
            summarize(fixture)
        self.assertNotIn("PRIVATE", str(error.exception))

    def test_cli_is_read_only_and_labels_demo_separately(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "sample.json"
            raw = json.dumps(synthetic_example()).encode()
            path.write_bytes(raw)
            output = io.StringIO()
            with redirect_stdout(output):
                self.assertEqual(main(["--input", str(path)]), 0)
            self.assertEqual(path.read_bytes(), raw)
            self.assertNotIn("P01", output.getvalue())
            self.assertEqual(json.loads(output.getvalue())["source"], "operator_supplied_records_not_independently_verified")
            path.write_text('{"schema_version":1,"schema_version":2}')
            failure = io.StringIO()
            with redirect_stderr(failure), redirect_stdout(io.StringIO()):
                self.assertEqual(main(["--input", str(path)]), 2)
            self.assertIn("duplicate JSON field", failure.getvalue())
        output = io.StringIO()
        with redirect_stdout(output):
            self.assertEqual(main(["--demo"]), 0)
        self.assertEqual(json.loads(output.getvalue())["source"], "synthetic_example_not_pilot_evidence")


if __name__ == "__main__":
    unittest.main()
