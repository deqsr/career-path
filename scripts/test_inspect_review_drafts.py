"""Draft inspection never mutates status or writes to a database."""
import unittest
from collections import Counter
from copy import deepcopy
from pathlib import Path

from inspect_review_drafts import inspect_draft, read_mapping

ROOT = Path(__file__).resolve().parents[1]


class ReviewDraftInspectionTests(unittest.TestCase):
    def setUp(self):
        content = ROOT / "apps" / "api" / "app" / "content"
        self.base = read_mapping(content / "review" / "ai-backend.yaml")
        self.draft = read_mapping(ROOT / "docs" / "review-drafts" / "ai-backend.yaml")
        module = read_mapping(content / "modules" / "ai-backend.yaml")
        self.known = {lesson["id"] for lesson in module["lessons"]}

    def inspect(self, data):
        return inspect_draft(self.base, data, "ai-backend", self.known)

    def test_complete_additive_draft_read_only(self):
        before = deepcopy(self.draft)
        result = self.inspect(self.draft)
        self.assertEqual(result["objectives"], 15)
        self.assertEqual(result["draft_items"], 30)
        self.assertEqual(result["lessons"], {f"lesson-ai-{n}": 3 for n in range(10, 15)})
        self.assertEqual(result["choice_correct_positions"], {1: 5, 2: 5, 3: 5})
        by_lesson = {}
        for item in self.draft["items"]:
            if item["kind"] != "choice":
                continue
            position = next(i for i, option in enumerate(item["options"], 1)
                            if option["option_id"] == item["correct_option_id"])
            by_lesson.setdefault(item["source_id"], Counter())[position] += 1
        self.assertEqual(by_lesson, {f"lesson-ai-{n}": Counter({1: 1, 2: 1, 3: 1})
                                     for n in range(10, 15)})
        self.assertEqual(self.draft, before)
        self.assertTrue(all(row["publication_status"] == "draft" for row in self.draft["items"]))

    def test_uniform_position_is_an_editorial_signal_not_approval(self):
        data = deepcopy(self.draft)
        for item in data["items"]:
            if item["kind"] == "choice":
                item["options"].sort(key=lambda option: option["option_id"] != item["correct_option_id"])
        before = deepcopy(data)
        result = self.inspect(data)
        self.assertEqual(result["choice_correct_positions"], {1: 15})
        self.assertEqual(data, before)
        self.assertTrue(all(row["publication_status"] == "draft" for row in data["items"]))

    def test_refuses_invalid_draft(self):
        for mutation in (
            "status", "objective-collision", "item-collision", "unknown-lesson",
            "missing-prerequisite", "source-mismatch", "missing-variant",
            "wrong-revision", "family-collision", "option-collision",
        ):
            with self.subTest(mutation=mutation):
                data = deepcopy(self.draft)
                objective, item = data["objectives"][0], data["items"][0]
                if mutation == "status":
                    item["publication_status"] = "published"
                elif mutation == "objective-collision":
                    objective["id"] = self.base["objectives"][0]["id"]
                elif mutation == "item-collision":
                    item["item_id"] = self.base["items"][0]["item_id"]
                elif mutation == "unknown-lesson":
                    objective["lesson_id"] = "unknown"
                elif mutation == "missing-prerequisite":
                    item["required_lesson_ids"] = []
                elif mutation == "source-mismatch":
                    item["source_id"] = "lesson-ai-1"
                elif mutation == "missing-variant":
                    data["items"].pop(0)
                elif mutation == "wrong-revision":
                    data["catalog_revision"] += 1
                elif mutation == "family-collision":
                    item["variant_family_id"] = self.base["items"][0]["variant_family_id"]
                else:
                    item["options"][1]["option_id"] = self.base["items"][0]["options"][1]["option_id"]
                with self.assertRaises(ValueError):
                    self.inspect(data)


if __name__ == "__main__":
    unittest.main()
