"""Prepare one assessment locale candidate for human review, never approval.

Examples:
    python scripts/prepare_assessment_locale.py --module python-core --quiz quiz-python-core-1
    python scripts/prepare_assessment_locale.py --module ai-backend --interview iq-ai-1

The stdout YAML list item is a draft replacement for its matching ID inside a
bundled locale module. It is NOT a whole module or a learner-facing response.
Review source and translation side-by-side using review_translation_preview.py
before any approved transcription. This script never writes files or promotes
a marker, and no generated item can activate localization as emitted.
"""

import argparse
import hashlib
import sys
from copy import deepcopy
from pathlib import Path

import yaml
from review_translation_preview import (
    _LOCALE,
    _QUIZ_FILE,
    _SLUG,
    _TASK_SUPPLEMENTS,
    MODULES,
    _interview_candidates,
    _record_json,
    inspect_interview_supplement,
    inspect_quiz_supplement,
    read_task_supplement,
)

_QUIZ_PROSE = ("prompt", "options", "explanation")
_INTERVIEW_PROSE = ("question", "model_answer", "key_points", "red_flags", "star_example")


class CandidateError(ValueError):
    """A candidate is missing or has failed source validation."""


def build_candidate(
    original: dict, supplement: dict, module: str, locale: str,
    item_id: str, kind: str, convention: str,
) -> tuple[int, dict]:
    if kind == "quiz":
        rows, warnings = inspect_quiz_supplement(original, supplement, module, locale, convention)
        prose = _QUIZ_PROSE
    elif kind == "interview":
        rows, warnings = inspect_interview_supplement(original, supplement, module, locale, convention)
        prose = _INTERVIEW_PROSE
    else:
        raise CandidateError("unknown assessment kind")
    if warnings:
        raise CandidateError("; ".join(warnings))
    # Refuse ambiguous or inconsistent files even if the chosen row is valid.
    failures = [f"{source['id']}: {'; '.join(errors)}" for source, _, _, errors in rows if errors]
    if failures:
        raise CandidateError("; ".join(failures))
    matches = [(index, source, target, status) for index, (source, target, status, _) in enumerate(rows, 1)
               if source["id"] == item_id]
    if len(matches) != 1:
        raise CandidateError("unknown or duplicate canonical item ID")
    position, source, target, status = matches[0]
    if target is None or status != "draft":
        raise CandidateError("a valid draft supplement row is required")
    raw = _record_json(source)
    if raw is None:
        raise CandidateError("canonical source is not JSON-compatible")
    # Copy canonical fields, including correct_index and other grading metadata,
    # rather than trusting or retranscribing corresponding supplement fields.
    candidate = deepcopy(source)
    for key in prose:
        if key in target:
            candidate[key] = deepcopy(target[key])
    candidate["source_record_sha256"] = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    candidate[f"{kind}_translation_status"] = "draft"
    return position, candidate


def prepare_candidate(
    root: Path, drafts: Path, module: str, locale: str, item_id: str, kind: str,
) -> tuple[int, dict]:
    if not _SLUG.fullmatch(module) or not _LOCALE.fullmatch(locale) or locale == "uk":
        raise CandidateError("choose an exact canonical module slug and non-source locale")
    original, error = read_task_supplement(root / f"{module}.yaml")
    if error or original is None:
        raise CandidateError("cannot read unique-key canonical source")
    if kind == "quiz":
        options = []
        for path in drafts.glob(f"*.{locale}.yaml"):
            match = _QUIZ_FILE.fullmatch(path.name)
            if match and match[1] == module and match[3] == locale:
                options.append((path, match[2]))
        if len(options) != 1:
            raise CandidateError("expected exactly one matching quiz supplement")
        path, convention = options[0]
        supplement, error = read_task_supplement(path)
        if error or supplement is None:
            raise CandidateError("cannot read unique-key quiz supplement")
    elif kind == "interview":
        candidates, warnings = _interview_candidates(drafts, locale)
        if warnings:
            raise CandidateError("; ".join(warnings))
        options = candidates.get(module, [])
        if len(options) != 1:
            raise CandidateError("expected exactly one matching interview supplement")
        supplement, convention = options[0]
    else:
        raise CandidateError("unknown assessment kind")
    return build_candidate(original, supplement, module, locale, item_id, kind, convention)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--module", required=True, help="exact canonical module ID")
    parser.add_argument("--locale", default="en", help="draft target locale (default en)")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--quiz", help="exact authored quiz ID")
    group.add_argument("--interview", help="exact authored interview ID")
    args = parser.parse_args()
    kind = "quiz" if args.quiz is not None else "interview"
    item_id = args.quiz if kind == "quiz" else args.interview
    try:
        position, candidate = prepare_candidate(
            MODULES, _TASK_SUPPLEMENTS, args.module, args.locale, item_id, kind,
        )
    except (CandidateError, ValueError, RecursionError, yaml.YAMLError) as exc:
        print(f"Candidate not prepared: {exc}", file=sys.stderr)
        return 1
    print(
        f"Editor-only draft for {args.module}/{item_id}, {args.locale}, canonical position {position}. "
        "Review text and answer/rubric correspondence manually. No file changed; NOT approved.",
        file=sys.stderr,
    )
    # stdout is parseable YAML, for manual review/copy only. Preserve key order
    # (including structured STAR fields) and never print a reviewed marker.
    print(yaml.safe_dump([candidate], allow_unicode=True, sort_keys=False), end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
