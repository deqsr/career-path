"""Labelled rubric calibration.  No answer or credential is written to a report."""

from collections import Counter
from dataclasses import dataclass

from app.api.schemas.retention import AIConnection
from app.core.config import Settings
from app.services.recall_grader import GradingUnavailable, grade_short_answer


@dataclass(frozen=True)
class CalibrationReport:
    answers: int
    criteria: int
    matched_criteria: int
    unavailable: int
    verdict_matches: int

    @property
    def criterion_accuracy(self) -> float:
        return self.matched_criteria / self.criteria if self.criteria else 0.0

    @property
    def passes(self) -> bool:
        return self.answers >= 30 and self.criterion_accuracy >= 0.90


def validate_fixture(cases: list[dict], items: dict[str, dict]) -> None:
    if len(cases) < 30:
        raise ValueError("Calibration requires at least 30 labelled answers")
    counts = Counter(case.get("expected") for case in cases)
    if any(counts[status] < 10 for status in ("correct", "partial", "incorrect")):
        raise ValueError("Calibration requires at least 10 answers per verdict")
    for index, case in enumerate(cases):
        item = items.get(case.get("item_id"))
        if item is None or item.get("kind") != "short_answer":
            raise ValueError(f"Case {index}: unknown short-answer item")
        if not isinstance(case.get("answer"), str) or not 1 <= len(case["answer"].strip()) <= 4000:
            raise ValueError(f"Case {index}: invalid answer")
        expected_ids = {criterion["criterion_id"] for criterion in item["rubric"]}
        if set(case.get("criteria", {})) != expected_ids:
            raise ValueError(f"Case {index}: criterion IDs do not match authored rubric")
        statuses = list(case["criteria"].values())
        if any(status not in ("met", "partial", "missed") for status in statuses):
            raise ValueError(f"Case {index}: invalid criterion status")
        derived = "correct" if all(status == "met" for status in statuses) else (
            "incorrect" if all(status == "missed" for status in statuses) else "partial")
        if case["expected"] != derived:
            raise ValueError(f"Case {index}: verdict contradicts criterion labels")


async def run_calibration(cases: list[dict], items: dict[str, dict],
                          connection: AIConnection, settings: Settings) -> CalibrationReport:
    validate_fixture(cases, items)
    matched = unavailable = verdict_matches = criteria_count = 0
    for case in cases:
        item = items[case["item_id"]]
        criteria_count += len(case["criteria"])
        try:
            result = await grade_short_answer(
                item["prompt_markdown"], item["rubric"], item["reference_answer"],
                case["answer"], connection, settings,
            )
        except GradingUnavailable:
            unavailable += 1
            continue
        actual = {criterion["criterion_id"]: criterion["status"]
                  for criterion in result.criteria_results}
        matched += sum(actual.get(criterion_id) == status
                       for criterion_id, status in case["criteria"].items())
        verdict_matches += result.status == case["expected"]
    return CalibrationReport(len(cases), criteria_count, matched, unavailable, verdict_matches)
