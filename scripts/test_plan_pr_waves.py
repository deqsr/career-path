"""Synthetic offline graph regressions; no repository/network operations."""

import unittest

from plan_pr_waves import plan_graph


def pr(number, state="open", base="main", deps=()):
    return {"number": number, "head": f"{number:040x}", "state": state, "base": base, "depends_on": list(deps)}


def graph(*rows):
    return {"main_head": "a" * 40, "pull_requests": list(rows)}


def wave_numbers(report):
    return [[row["number"] for row in wave["pull_requests"]] for wave in report["waves"]]


class PlannerTests(unittest.TestCase):
    def test_cross_dependencies_and_drafts(self):
        report = plan_graph(graph(
            pr(1, "merged"), pr(2), pr(3, "draft", 1), pr(4, "open", 3, [2]), pr(5, "open", 1),
        ))
        self.assertEqual(report["validation_errors"], [])
        self.assertEqual(wave_numbers(report), [[2, 3, 5], [4]])
        self.assertEqual([row["number"] for row in report["ready_now"]], [2, 5])
        blocked = {row["number"]: row["reasons"] for row in report["blocked"]}
        self.assertIn("Draft", blocked[3][0])
        self.assertIn("#2 (open)", blocked[4][0])
        self.assertIn("#3 (draft)", blocked[4][0])

    def test_closed_and_missing_block_descendants(self):
        report = plan_graph(graph(
            pr(1, "closed"), pr(2, base=1), pr(3, deps=[99]), pr(4, base=3), pr(5),
        ))
        self.assertEqual(wave_numbers(report), [[5]])
        self.assertEqual([row["number"] for row in report["ready_now"]], [5])
        blocked = {row["number"]: " ".join(row["reasons"]) for row in report["blocked"]}
        self.assertIn("closed", blocked[1])
        self.assertIn("Blocked prerequisite", blocked[2])
        self.assertIn("Missing prerequisite", blocked[3])
        self.assertIn("Blocked prerequisite", blocked[4])
        self.assertTrue(report["validation_errors"])

    def test_cycles_include_downstream_not_independent_nodes(self):
        report = plan_graph(graph(pr(1, base=2), pr(2, deps=[1]), pr(3, base=1), pr(4)))
        self.assertEqual(wave_numbers(report), [[4]])
        self.assertTrue(any("cycle" in error for error in report["validation_errors"]))
        self.assertEqual({row["number"] for row in report["blocked"]}, {1, 2, 3})

    def test_invalid_schema_stops_plan(self):
        duplicate = plan_graph(graph(pr(1), pr(1)))
        self.assertTrue(any("Duplicate" in error for error in duplicate["validation_errors"]))
        self.assertEqual(duplicate["waves"], [])
        bad = plan_graph(graph(pr(2, "unknown"), {**pr(3), "head": "not-a-sha"}, pr(4, base=1, deps=[1])))
        self.assertEqual(len(bad["validation_errors"]), 3)
        self.assertEqual(bad["waves"], [])

    def test_merged_marker_cannot_hide_unmerged_prerequisite(self):
        report = plan_graph(graph(pr(1, "draft"), pr(2, "merged", 1), pr(3, base=2)))
        self.assertTrue(any("Merged marker" in error for error in report["validation_errors"]))
        self.assertEqual(wave_numbers(report), [[1]])
        self.assertEqual({row["number"] for row in report["blocked"]}, {1, 2, 3})


if __name__ == "__main__":
    unittest.main()
