"""Isolated synthetic checks for the read-only authoring preview."""

from copy import deepcopy
import unittest

import yaml

from course_author_preview import DuplicateKeyError, UniqueLoader, inspect_catalog


class AuthorPreviewTest(unittest.TestCase):
    def setUp(self):
        self.modules = {"m": {
            "id": "m", "title": "Module", "summary": "Summary", "sequence": 1,
            "estimated_hours": 2,
            "lessons": [{"id": "lesson-m", "title": "Lesson", "sequence": 1,
                         "steps": [{"title": "Step"}]}],
            "tasks": [{"id": "task-m", "title": "Task", "target_lesson_id": "lesson-m"}],
            "quizzes": [{"id": "quiz-m", "prompt": "Question", "options": ["a", "b"],
                         "correct_index": 1, "explanation": "Why"}],
        }}
        self.reviews = {"m": {
            "module_id": "m", "objectives": [{"id": "objective-m", "lesson_id": "lesson-m"}],
            "items": [{"item_id": "item-m", "objective_id": "objective-m",
                       "publication_status": "draft"}],
        }}

    def test_valid_preview_does_not_promote_or_mutate(self):
        snapshot = deepcopy((self.modules, self.reviews))
        preview, errors, warnings = inspect_catalog(self.modules, self.reviews)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])
        self.assertEqual(preview["m"]["statuses"], {"draft": 1})
        self.assertEqual((self.modules, self.reviews), snapshot)

    def test_invalid_structures(self):
        cases = [
            (lambda m, r: m["m"]["tasks"][0].update(target_lesson_id="missing"), "unknown lesson"),
            (lambda m, r: m["m"]["lessons"].append(deepcopy(m["m"]["lessons"][0])), "duplicate ID"),
            (lambda m, r: m["m"].update(prerequisites=["m"]), "prerequisite cycle"),
            (lambda m, r: m["m"]["quizzes"][0].update(correct_index=4), "outside options"),
            (lambda m, r: r["m"]["items"][0].update(objective_id="missing"), "unknown objective"),
            (lambda m, r: r["m"]["items"][0].update(publication_status="approved"), "invalid or missing status"),
            (lambda m, r: m["m"].update(lessons="invalid"), "expected list"),
        ]
        for change, expected in cases:
            with self.subTest(expected=expected):
                modules, reviews = deepcopy((self.modules, self.reviews))
                change(modules, reviews)
                self.assertTrue(any(expected in err for err in inspect_catalog(modules, reviews)[1]))

    def test_duplicate_yaml_mapping_key(self):
        with self.assertRaises(DuplicateKeyError):
            yaml.load("id: first\nid: second", Loader=UniqueLoader)


if __name__ == "__main__":
    unittest.main()
