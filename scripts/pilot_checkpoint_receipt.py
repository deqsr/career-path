"""Read-only structural accounting for the private 7/21-day pilot checkpoints.

No database, network or provider. A receipt describes operator-supplied records;
it cannot attest to actual participants, independent evidence, or learning gains.
Use --demo for a clearly labelled synthetic rehearsal.
"""

import argparse
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

MAX_BYTES = 256_000
MAX_PARTICIPANTS = 100
DAYS = (7, 21)
TRI = ("yes", "no", "unknown")
INDEPENDENT = ("independent_correct", "independent_partial", "independent_incorrect")
OUTCOMES = (*INDEPENDENT, "assisted", "self_check", "pending", "technical", "skip", "unverified", "not_observed")
MISSING_REASONS = ("no_eligible_variant", "not_returned", "technical_failure", "interrupted", "unknown")
ROOT_FIELDS = {"schema_version", "build_sha", "planned", "opted_in", "withdrawn", "participants", "observations"}
PARTICIPANT_FIELDS = {"code", "as_of_day"}
OBSERVATION_FIELDS = {"code", "planned_day", "actual_day", "gap_hours", "unseen_variant", "outside_practice", "outcome", "missing_reason"}


class RecordError(ValueError):
    pass


def require(condition, message):
    if not condition:
        # Callers use fixed descriptions and row numbers, never input values.
        raise RecordError(message)


def integer(value, low, high):
    return type(value) is int and low <= value <= high


def exact_fields(value, fields, label):
    require(type(value) is dict and set(value) == fields, f"{label}: expected exactly the documented fields")


def validate(document):
    exact_fields(document, ROOT_FIELDS, "document")
    require(type(document["schema_version"]) is int and document["schema_version"] == 1, "unsupported schema_version")
    require(isinstance(document["build_sha"], str) and re.fullmatch(r"[0-9a-f]{40}", document["build_sha"]), "build_sha must be a 40-character lowercase Git SHA")
    planned, opted, withdrawn = (document[key] for key in ("planned", "opted_in", "withdrawn"))
    require(integer(planned, 1, MAX_PARTICIPANTS) and integer(opted, 0, planned)
            and integer(withdrawn, 0, opted), "invalid planned/opted-in/withdrawn counts")
    participants, observations = document["participants"], document["observations"]
    require(type(participants) is list and len(participants) == opted - withdrawn, "participant rows must equal opted_in minus withdrawn")
    require(type(observations) is list and len(observations) <= 2 * len(participants), "too many observation rows")
    active = {}
    for index, row in enumerate(participants, 1):
        label = f"participant row {index}"
        exact_fields(row, PARTICIPANT_FIELDS, label)
        code, day = row["code"], row["as_of_day"]
        require(isinstance(code, str) and re.fullmatch(r"P[0-9]{2,4}", code), f"{label}: code must be a pseudonym such as P01")
        require(code not in active, f"{label}: duplicate participant code")
        require(integer(day, 0, 3650), f"{label}: invalid relative as_of_day")
        active[code] = day
    rows = {}
    for index, row in enumerate(observations, 1):
        label = f"observation row {index}"
        exact_fields(row, OBSERVATION_FIELDS, label)
        code, planned_day = row["code"], row["planned_day"]
        require(isinstance(code, str) and code in active, f"{label}: unknown or withdrawn participant")
        require(type(planned_day) is int and planned_day in DAYS, f"{label}: planned_day must be 7 or 21")
        key = (code, planned_day)
        require(key not in rows, f"{label}: duplicate participant/checkpoint")
        actual, gap, outcome = row["actual_day"], row["gap_hours"], row["outcome"]
        require(outcome in OUTCOMES and row["unseen_variant"] in TRI and row["outside_practice"] in TRI,
                f"{label}: use only documented outcome/exposure values")
        require(actual is None or integer(actual, 0, active[code]), f"{label}: actual_day exceeds recorded observation period or is invalid")
        if outcome == "not_observed":
            require(row["missing_reason"] in MISSING_REASONS and gap is None and row["unseen_variant"] == "unknown",
                    f"{label}: not-observed row needs a reason, unknown variant and no measured gap")
            require(actual is not None or active[code] >= planned_day, f"{label}: checkpoint not due and no actual check date")
        else:
            require(actual is not None and row["missing_reason"] is None, f"{label}: observed attempt requires actual_day and no missing_reason")
            require(gap is None or (type(gap) in (int, float) and 0 <= gap <= (actual + 1) * 24
                                    and math.isfinite(gap)),
                    f"{label}: invalid gap_hours for the recorded pilot days")
        rows[key] = row
    return active, rows


def summarize(document, *, synthetic=False):
    active, rows = validate(document)
    checkpoints = []
    for day in DAYS:
        recorded = [row for (_, planned_day), row in rows.items() if planned_day == day]
        observed = [row for row in recorded if row["outcome"] != "not_observed"]
        missing = [row for row in recorded if row["outcome"] == "not_observed"]
        absent = [as_of for code, as_of in active.items() if (code, day) not in rows]
        outcomes = Counter(row["outcome"] for row in observed)
        gaps = Counter("unknown" if row["gap_hours"] is None else "under_168h" if row["gap_hours"] < 168
                       else "168_to_under_504h" if row["gap_hours"] < 504 else "504h_or_more" for row in observed)
        timing = Counter("unknown" if row["actual_day"] is None else "early" if row["actual_day"] < day
                         else "on_day" if row["actual_day"] == day else "late" for row in recorded)
        checkpoints.append({
            "planned_day": day,
            "not_due_no_record": sum(as_of < day for as_of in absent),
            "due_missing_record": sum(as_of >= day for as_of in absent),
            "recorded_not_observed": len(missing),
            "observed_attempts": len(observed),  # exactly one designated attempt/code/checkpoint
            "outcomes": {outcome: outcomes[outcome] for outcome in OUTCOMES if outcome != "not_observed"},
            "independent_verified_outcomes": {
                "correct": outcomes["independent_correct"], "partial": outcomes["independent_partial"],
                "incorrect": outcomes["independent_incorrect"], "denominator": sum(outcomes[k] for k in INDEPENDENT),
            },
            "unseen_variant_reported": dict(Counter(row["unseen_variant"] for row in observed)),
            "outside_practice_reported": dict(Counter(row["outside_practice"] for row in observed)),
            "recorded_elapsed_gap_hours": dict(gaps),
            "record_timing": dict(timing),
            "missing_reasons": dict(Counter(row["missing_reason"] for row in missing)),
        })
    return {
        "kind": "pilot_checkpoint_accounting",
        "source": "synthetic_example_not_pilot_evidence" if synthetic else "operator_supplied_records_not_independently_verified",
        "build_sha": document["build_sha"],
        "participants": {"planned": document["planned"], "opted_in": document["opted_in"],
                         "withdrawn": document["withdrawn"], "active": len(active)},
        "checkpoints": checkpoints,
        "limitations": "Private structural tally only. Does not establish observed independent evidence, unseen exposure, retention gain, publication or pilot completion.",
    }


def _unique_object(pairs):
    values = {}
    for key, value in pairs:
        require(key not in values, "duplicate JSON field")
        values[key] = value
    return values


def _reject_nonfinite(_value):
    raise RecordError("nonfinite JSON number")


def read_records(path):
    try:
        with path.open("rb") as source:
            raw = source.read(MAX_BYTES + 1)
        require(len(raw) <= MAX_BYTES, "input exceeds size limit")
        return json.loads(raw.decode("utf-8"), object_pairs_hook=_unique_object, parse_constant=_reject_nonfinite)
    except RecordError:
        raise
    except (OSError, UnicodeError, ValueError, RecursionError, OverflowError) as exc:
        raise RecordError("cannot read bounded UTF-8 JSON") from exc


def synthetic_example():
    return {
        "schema_version": 1, "build_sha": "0" * 40,
        "planned": 4, "opted_in": 4, "withdrawn": 1,
        "participants": [{"code": "P01", "as_of_day": 22}, {"code": "P02", "as_of_day": 10}, {"code": "P03", "as_of_day": 8}],
        "observations": [
            {"code": "P01", "planned_day": 7, "actual_day": 8, "gap_hours": 170,
             "unseen_variant": "yes", "outside_practice": "unknown", "outcome": "independent_correct", "missing_reason": None},
            {"code": "P01", "planned_day": 21, "actual_day": 21, "gap_hours": None,
             "unseen_variant": "unknown", "outside_practice": "unknown", "outcome": "not_observed", "missing_reason": "no_eligible_variant"},
            {"code": "P02", "planned_day": 7, "actual_day": 7, "gap_hours": None,
             "unseen_variant": "unknown", "outside_practice": "yes", "outcome": "self_check", "missing_reason": None},
        ],
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--input", type=Path, help="explicit private pseudonymous checkpoint JSON")
    group.add_argument("--demo", action="store_true", help="synthetic example only")
    args = parser.parse_args(argv)
    try:
        receipt = summarize(synthetic_example() if args.demo else read_records(args.input), synthetic=args.demo)
    except RecordError as exc:
        print(f"Invalid pilot records: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(receipt, indent=2, sort_keys=True, allow_nan=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
