import json
from pathlib import Path

import httpx
import pytest
import yaml

from app.api.schemas.retention import AIConnection
from app.core.config import Settings
from app.services.recall_grader import GradingUnavailable, grade_short_answer
from app.services.retention_calibration import CalibrationReport, validate_fixture

CONNECTION = AIConnection(api_base_url="http://localhost:20128/v1", model="test", api_key="secret")
RUBRIC = [{"criterion_id": "meaning", "description": "Explains the meaning"}]


def transport_for(criteria: list[dict]) -> httpx.MockTransport:
    body = {"choices": [{"message": {"content": json.dumps({"criteria": criteria,
                                                            "overall": "correct"})}}]}
    return httpx.MockTransport(lambda _: httpx.Response(200, json=body))


def raw_transport(content: str) -> httpx.MockTransport:
    return httpx.MockTransport(lambda _: httpx.Response(200, json={"choices": [{"message": {"content": content}}]}))


@pytest.mark.asyncio
async def test_service_derives_verdict_from_criteria() -> None:
    result = await grade_short_answer("Prompt", RUBRIC, "Reference", "The value is zero",
                                      CONNECTION, Settings(),
                                      transport=transport_for([{"criterion_id": "meaning",
                                                                "status": "missed", "evidence": ""}]))
    assert result.status == "incorrect"


@pytest.mark.asyncio
async def test_unknown_criterion_and_fabricated_evidence_unavailable() -> None:
    for criterion in ({"criterion_id": "unknown", "status": "met", "evidence": "zero"},
                      {"criterion_id": "meaning", "status": "met", "evidence": "not in answer"}):
        with pytest.raises(GradingUnavailable):
            await grade_short_answer("Prompt", RUBRIC, "Reference", "The value is zero",
                                     CONNECTION, Settings(), transport=transport_for([criterion]))


@pytest.mark.asyncio
async def test_invalid_json_duplicate_ids_and_partial_without_quote_are_unavailable() -> None:
    cases = [
        raw_transport("not JSON"),
        transport_for([{"criterion_id": "meaning", "status": "met", "evidence": "zero"},
                       {"criterion_id": "meaning", "status": "met", "evidence": "zero"}]),
        transport_for([{"criterion_id": "meaning", "status": "partial", "evidence": ""}]),
    ]
    for transport in cases:
        with pytest.raises(GradingUnavailable):
            await grade_short_answer("Prompt", RUBRIC, "Reference", "The value is zero",
                                     CONNECTION, Settings(), transport=transport)


def test_labelled_pilot_fixture_has_balanced_rubric_cases() -> None:
    root = Path(__file__).resolve().parents[1]
    cases = json.loads((root / "tests" / "fixtures" / "retention_grading.json").read_text(encoding="utf-8"))
    bank = yaml.safe_load((root / "app" / "content" / "review" / "python-core.yaml").read_text(encoding="utf-8"))
    items = {item["item_id"]: item for item in bank["items"]}
    validate_fixture(cases, items)
    assert len(cases) == 30
    assert sum(len(case["criteria"]) for case in cases) == 60
    assert CalibrationReport(30, 60, 54, 0, 27).passes
    assert not CalibrationReport(30, 60, 53, 0, 27).passes
    with pytest.raises(ValueError, match="at least 30"):
        validate_fixture(cases[:29], items)
