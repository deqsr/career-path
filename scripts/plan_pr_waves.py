"""Plan dependency waves from an explicit, offline pull-request graph.

This is planning only: no GitHub requests, git commands, PR updates or merges.
Pass JSON on stdin; --json produces a machine-readable report.
"""

import argparse
import json
import re
import sys
from dataclasses import dataclass

_SHA = re.compile(r"[0-9a-fA-F]{40}")
_STATES = {"open", "draft", "merged", "closed"}


@dataclass(frozen=True)
class PullRequest:
    number: int
    head: str
    state: str
    base: str | int
    dependencies: tuple[int, ...]

    @property
    def prerequisites(self) -> tuple[int, ...]:
        parents = (self.base,) if isinstance(self.base, int) else ()
        return parents + self.dependencies

    def summary(self) -> dict:
        return {"number": self.number, "head": self.head, "state": self.state}


def positive_number(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


def valid_sha(value: object) -> bool:
    return isinstance(value, str) and bool(_SHA.fullmatch(value))


def read_graph(document: object) -> tuple[str | None, dict[int, PullRequest], list[str]]:
    if not isinstance(document, dict):
        return None, {}, ["Expected a graph object."]
    main_head = document.get("main_head")
    errors = []
    if not valid_sha(main_head):
        errors.append("main_head must be an explicit 40-character Git SHA.")
    rows = document.get("pull_requests")
    if not isinstance(rows, list):
        return main_head if valid_sha(main_head) else None, {}, errors + ["pull_requests must be a list."]
    nodes: dict[int, PullRequest] = {}
    seen = set()
    for index, row in enumerate(rows, 1):
        if not isinstance(row, dict) or not positive_number(row.get("number")):
            errors.append(f"Row {index}: invalid pull request number.")
            continue
        number = row["number"]
        if number in seen:
            errors.append(f"Duplicate PR #{number}.")
            continue
        seen.add(number)
        head, state, base = row.get("head"), row.get("state"), row.get("base")
        deps = row.get("depends_on")
        valid = True
        if not valid_sha(head):
            errors.append(f"PR #{number}: head must be an explicit 40-character Git SHA.")
            valid = False
        if not isinstance(state, str) or state not in _STATES:
            errors.append(f"PR #{number}: unknown state; expected open, draft, merged, or closed.")
            valid = False
        if base != "main" and not positive_number(base):
            errors.append(f"PR #{number}: base must be main or an explicit predecessor PR number.")
            valid = False
        if not isinstance(deps, list) or not all(positive_number(dep) for dep in deps):
            errors.append(f"PR #{number}: depends_on must be a list of explicit PR numbers.")
            valid = False
        elif len(set(deps)) != len(deps) or base in deps:
            errors.append(f"PR #{number}: duplicate prerequisite reference.")
            valid = False
        if valid:
            nodes[number] = PullRequest(number, head.lower(), state, base, tuple(deps))
    return main_head.lower() if valid_sha(main_head) else None, nodes, errors


def plan_graph(document: object) -> dict:
    main_head, nodes, errors = read_graph(document)
    report = {
        "main_head": main_head,
        "validation_errors": errors,
        "waves": [],
        "ready_now": [],
        "blocked": [],
        "notice": "Planning only. Waves include drafts; ready_now means recorded dependencies are merged, not merge authorization or verified checks.",
    }
    # Ambiguous/malformed rows do not permit a trustworthy plan.
    if errors:
        report["notice"] += " Graph is invalid; correct the explicit snapshot before planning."
        return report

    hard: dict[int, list[str]] = {}
    for number, node in nodes.items():
        missing = sorted(dep for dep in node.prerequisites if dep not in nodes)
        if missing:
            message = f"Missing prerequisite PR(s): {', '.join(f'#{dep}' for dep in missing)}."
            errors.append(f"PR #{number}: {message}")
            hard.setdefault(number, []).append(message)
        if node.state == "closed":
            hard.setdefault(number, []).append("Recorded as closed without merge.")
        if node.state == "merged":
            unresolved = sorted(dep for dep in node.prerequisites if dep in nodes and nodes[dep].state != "merged")
            if unresolved:
                message = f"Merged marker has unmerged prerequisites: {', '.join(f'#{dep}' for dep in unresolved)}."
                errors.append(f"PR #{number}: {message}")
                hard.setdefault(number, []).append(message)

    # Topological order on known references. Missing references are flagged
    # separately; unresolved residual nodes include cycle members and dependents.
    remaining = set(nodes)
    ordered = []
    processed: set[int] = set()
    while remaining:
        current = sorted(number for number in remaining if all(
            dep in processed or dep not in nodes for dep in nodes[number].prerequisites
        ))
        if not current:
            affected = sorted(remaining)
            errors.append("Dependency cycle or downstream of cycle: " + ", ".join(f"#{n}" for n in affected) + ".")
            for number in affected:
                hard.setdefault(number, []).append("Dependency cycle or downstream of cycle.")
            break
        ordered.extend(current)
        remaining.difference_update(current)
        processed.update(current)

    wave_number: dict[int, int] = {}
    waves: dict[int, list[dict]] = {}
    for number in ordered:
        node = nodes[number]
        blocked_deps = sorted(dep for dep in node.prerequisites if dep in hard)
        if blocked_deps:
            hard.setdefault(number, []).append("Blocked prerequisite(s): " + ", ".join(f"#{dep}" for dep in blocked_deps) + ".")
        if number in hard:
            continue
        if node.state == "merged":
            wave_number[number] = 0
            continue
        wave = 1 + max((wave_number[dep] for dep in node.prerequisites), default=0)
        wave_number[number] = wave
        waves.setdefault(wave, []).append(node.summary())

    report["waves"] = [{"wave": wave, "pull_requests": sorted(rows, key=lambda row: row["number"])}
                       for wave, rows in sorted(waves.items())]

    for number, node in sorted(nodes.items()):
        reasons = list(hard.get(number, []))
        if node.state == "draft":
            reasons.append("Draft; explicit review/readiness decision required.")
        pending = sorted(dep for dep in node.prerequisites if dep in nodes and nodes[dep].state != "merged")
        if pending and node.state != "merged":
            reasons.append("Prerequisites not merged: " + ", ".join(f"#{dep} ({nodes[dep].state})" for dep in pending) + ".")
        if reasons:
            report["blocked"].append({**node.summary(), "reasons": reasons})
        elif node.state == "open":
            report["ready_now"].append(node.summary())
    if errors:
        report["notice"] += " Graph is invalid; any listed waves are partial, not an actionable release plan."
    return report


def print_report(report: dict) -> None:
    print(f"Explicit snapshot main: {report['main_head'] or '(invalid)'}")
    for error in report["validation_errors"]:
        print(f"INVALID: {error}")
    print("Dependency waves (planning, including drafts):")
    for wave in report["waves"]:
        print(f"  Wave {wave['wave']}:")
        for row in wave["pull_requests"]:
            print(f"    #{row['number']} {row['state']} {row['head']}")
    print("Open with recorded prerequisites merged:")
    for row in report["ready_now"]:
        print(f"  #{row['number']} {row['head']}")
    print("Blocked / not ready now:")
    for row in report["blocked"]:
        print(f"  #{row['number']} {row['state']} {row['head']}")
        for reason in row["reasons"]:
            print(f"    {reason}")
    print(report["notice"])


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true", help="emit only the structured planning report")
    args = parser.parse_args()
    try:
        document = json.load(sys.stdin)
        report = plan_graph(document)
    except (ValueError, TypeError, OSError, RecursionError):
        report = plan_graph(None)
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print_report(report)
    return 1 if report["validation_errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
