"""Validate labelled answers, then optionally measure a configured AI grader."""

import argparse
import asyncio
import json
import os
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "apps" / "api"))


def main() -> int:
    from app.api.schemas.retention import AIConnection
    from app.core.config import Settings
    from app.services.retention_calibration import run_calibration, validate_fixture

    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Call the configured AI gateway; otherwise only validate labels")
    args = parser.parse_args()
    fixture = ROOT / "apps" / "api" / "tests" / "fixtures" / "retention_grading.json"
    bank = ROOT / "apps" / "api" / "app" / "content" / "review" / "python-core.yaml"
    cases = json.loads(fixture.read_text(encoding="utf-8"))
    items = {item["item_id"]: item for item in yaml.safe_load(bank.read_text(encoding="utf-8"))["items"]}
    validate_fixture(cases, items)
    print(f"Labelled fixture valid: {len(cases)} answers, {sum(len(case['criteria']) for case in cases)} criteria")
    if not args.live:
        return 0
    values = {key: os.environ.get(key) for key in ("RETENTION_AI_BASE_URL", "RETENTION_AI_MODEL", "RETENTION_AI_KEY")}
    if any(not value for value in values.values()):
        parser.error("Live calibration requires RETENTION_AI_BASE_URL, RETENTION_AI_MODEL, RETENTION_AI_KEY")
    connection = AIConnection(api_base_url=values["RETENTION_AI_BASE_URL"],
                              model=values["RETENTION_AI_MODEL"], api_key=values["RETENTION_AI_KEY"])
    report = asyncio.run(run_calibration(cases, items, connection, Settings()))
    print(json.dumps({
        "answers": report.answers, "criteria": report.criteria,
        "matched_criteria": report.matched_criteria, "criterion_accuracy": round(report.criterion_accuracy, 3),
        "unavailable": report.unavailable, "verdict_matches": report.verdict_matches,
        "gate_90_percent": report.passes,
    }))
    return 0 if report.passes else 1


if __name__ == "__main__":
    raise SystemExit(main())
