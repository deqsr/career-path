"""Read-only structural preview for canonical course authors (no database or execution)."""

from __future__ import annotations

import argparse
from collections import Counter
from pathlib import Path
import re
import unicodedata

import yaml

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "apps" / "api" / "app" / "content"
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$")
REVIEW_STATUSES = {"draft", "validated", "published", "suspended", "retired"}


class DuplicateKeyError(yaml.YAMLError):
    def __init__(self, line):
        self.line = line
        super().__init__("duplicate mapping key")


class UniqueLoader(yaml.SafeLoader):
    """Reject duplicate mapping keys instead of silently shadowing a field."""


def unique_mapping(loader, node):
    result = {}
    for key_node, value_node in node.value:
        key = loader.construct_object(key_node, deep=True)
        if not isinstance(key, (str, int, float, bool, type(None))):
            raise yaml.YAMLError("mapping key must be scalar")
        if key in result:
            raise DuplicateKeyError(key_node.start_mark.line + 1)
        result[key] = loader.construct_object(value_node, deep=True)
    return result


UniqueLoader.add_constructor("tag:yaml.org,2002:map", unique_mapping)


def display(value):
    # Titles and IDs are authored text; never let terminal controls execute.
    return "".join(" " if unicodedata.category(char).startswith("C") else char
                   for char in str(value))[:200]


def read_catalog(directory, errors):
    catalog = {}
    if not directory.is_dir():
        errors.append(f"{directory.name}: directory missing")
        return catalog
    for path in sorted(directory.glob("*.yaml")):
        if path.is_symlink() or path.resolve().parent != directory.resolve():
            errors.append(f"{path.name}: symlink or outside canonical directory")
            continue
        try:
            data = yaml.load(path.read_text(encoding="utf-8"), Loader=UniqueLoader)
        except DuplicateKeyError as exc:
            errors.append(f"{path.name} line {exc.line}: duplicate YAML mapping key")
            continue
        except (OSError, UnicodeError, yaml.YAMLError) as exc:
            mark = getattr(exc, "problem_mark", None)
            location = f" line {mark.line + 1}" if mark else ""
            errors.append(f"{path.name}{location}: invalid or unreadable YAML ({type(exc).__name__})")
            continue
        if not isinstance(data, dict):
            errors.append(f"{path.name}: expected top-level mapping")
            continue
        catalog[path.stem] = data
    return catalog


def rows(data, key, at, errors):
    entries = data.get(key, [])
    if not isinstance(entries, list):
        errors.append(f"{at}.{key}: expected list")
        return []
    valid = []
    for index, entry in enumerate(entries, 1):
        if isinstance(entry, dict):
            valid.append((index, entry))
        else:
            errors.append(f"{at}.{key}[{index}]: expected mapping")
    return valid


def text_field(row, key, at, errors):
    if not isinstance(row.get(key), str) or not row[key].strip():
        errors.append(f"{at}.{key}: expected nonempty text")


def remember(row, key, namespace, at, errors):
    identifier = row.get(key)
    if not isinstance(identifier, str) or not ID.fullmatch(identifier):
        errors.append(f"{at}.{key}: invalid or missing ID")
        return None
    if identifier in namespace:
        errors.append(f"{at}.{key}: duplicate ID {identifier} (first: {namespace[identifier]})")
    else:
        namespace[identifier] = at
    return identifier


def references(value, known, at, errors):
    if not isinstance(value, list):
        errors.append(f"{at}: expected list")
        return
    for index, identifier in enumerate(value, 1):
        if not isinstance(identifier, str) or identifier not in known:
            errors.append(f"{at}[{index}]: unknown reference {display(identifier)}")


def inspect_catalog(modules, reviews):
    """Validate references/structure and return preview rows + blockers; pure mapping inputs."""
    errors = []
    warnings = []
    module_ids, lesson_ids, task_ids, quiz_ids, interview_ids, reinforcement_ids = (
        {} for _ in range(6)
    )
    sequences = {}
    previews = {}
    module_records = {}
    for filename, module in modules.items():
        at = f"{filename}.yaml"
        identifier = remember(module, "id", module_ids, at, errors)
        if identifier != filename:
            errors.append(f"{at}: module id must match filename")
        if identifier:
            module_records[identifier] = module
        text_field(module, "title", at, errors)
        text_field(module, "summary", at, errors)
        hours = module.get("estimated_hours")
        if type(hours) not in (int, float) or hours <= 0:
            errors.append(f"{at}.estimated_hours: expected positive number")
        seq = module.get("sequence")
        if type(seq) is not int or seq < 1:
            errors.append(f"{at}.sequence: expected positive integer")
        elif seq in sequences:
            errors.append(f"{at}.sequence: duplicate sequence {seq}")
        else:
            sequences[seq] = at
        lessons = []
        lesson_sequences = set()
        for index, lesson in rows(module, "lessons", at, errors):
            loc = f"{at}.lessons[{index}]"
            lid = remember(lesson, "id", lesson_ids, loc, errors)
            text_field(lesson, "title", loc, errors)
            lesson_seq = lesson.get("sequence", 1)
            if type(lesson_seq) is not int or lesson_seq < 1 or lesson_seq in lesson_sequences:
                errors.append(f"{loc}.sequence: invalid/duplicate lesson sequence")
            else:
                lesson_sequences.add(lesson_seq)
            steps = rows(lesson, "steps", loc, errors)
            for step_index, step in steps:
                text_field(step, "title", f"{loc}.steps[{step_index}]", errors)
            if not steps and not lesson.get("content_markdown"):
                warnings.append(f"{loc}: no steps or authored markdown")
            lessons.append((lid, lesson.get("title", ""), len(steps)))
        tasks = []
        for index, task in rows(module, "tasks", at, errors):
            loc = f"{at}.tasks[{index}]"
            tid = remember(task, "id", task_ids, loc, errors)
            text_field(task, "title", loc, errors)
            tasks.append((tid, task.get("title", ""), task.get("target_lesson_id")))
        for index, quiz in rows(module, "quizzes", at, errors):
            loc = f"{at}.quizzes[{index}]"
            remember(quiz, "id", quiz_ids, loc, errors)
            text_field(quiz, "prompt", loc, errors)
            text_field(quiz, "explanation", loc, errors)
            options, correct = quiz.get("options"), quiz.get("correct_index")
            if not isinstance(options, list) or len(options) < 2 or not all(
                isinstance(opt, str) and opt.strip() for opt in options
            ):
                errors.append(f"{loc}.options: expected at least two text options")
            elif type(correct) is not int or not 0 <= correct < len(options):
                errors.append(f"{loc}.correct_index: outside options")
        for index, interview in rows(module, "interview_questions", at, errors):
            loc = f"{at}.interview_questions[{index}]"
            remember(interview, "id", interview_ids, loc, errors)
            text_field(interview, "question", loc, errors)
            text_field(interview, "model_answer", loc, errors)
        for index, item in rows(module, "reinforcement_tasks", at, errors):
            remember(item, "id", reinforcement_ids, f"{at}.reinforcement_tasks[{index}]", errors)
        previews[filename] = {"title": module.get("title", ""), "lessons": lessons, "tasks": tasks,
                              "statuses": Counter(), "review_available": filename in reviews}

    # Resolve links only after all module IDs and lesson IDs are collected.
    graph = {}
    for filename, module in modules.items():
        at = f"{filename}.yaml"
        prereqs = module.get("prerequisites", [])
        references(prereqs, module_ids, f"{at}.prerequisites", errors)
        if isinstance(prereqs, list):
            graph[filename] = [p for p in prereqs if isinstance(p, str) and p in module_records]
        for index, task in rows(module, "tasks", at, []):
            loc = f"{at}.tasks[{index}]"
            target = task.get("target_lesson_id")
            if target is None:
                warnings.append(f"{loc}: no target lesson")
            elif not isinstance(target, str) or target not in lesson_ids:
                errors.append(f"{loc}.target_lesson_id: unknown lesson {display(target)}")
            for prereq_index, prereq in rows(task, "prerequisites", loc, errors):
                lid = prereq.get("lesson_id")
                if lid is not None and (not isinstance(lid, str) or lid not in lesson_ids):
                    errors.append(f"{loc}.prerequisites[{prereq_index}].lesson_id: unknown lesson {display(lid)}")

    visiting, visited = set(), set()
    def visit(node, path):
        if node in visiting:
            errors.append("module prerequisite cycle: " + " -> ".join(path + [node]))
            return
        if node in visited:
            return
        visiting.add(node)
        for other in graph.get(node, []):
            visit(other, path + [node])
        visiting.remove(node)
        visited.add(node)

    for node in graph:
        visit(node, [])

    all_objectives, all_items = {}, {}
    for filename, bank in reviews.items():
        at = f"review/{filename}.yaml"
        if bank.get("module_id") != filename or filename not in module_ids:
            errors.append(f"{at}: unknown or mismatched module_id")
        objectives = {}
        own_lessons = {lesson[0] for lesson in previews.get(filename, {}).get("lessons", []) if lesson[0]}
        for index, objective in rows(bank, "objectives", at, errors):
            loc = f"{at}.objectives[{index}]"
            oid = remember(objective, "id", all_objectives, loc, errors)
            if oid:
                objectives[oid] = loc
            lesson = objective.get("lesson_id")
            if lesson is not None and (not isinstance(lesson, str) or lesson not in own_lessons):
                errors.append(f"{loc}.lesson_id: unknown lesson in module {display(lesson)}")
            references(objective.get("prerequisite_lesson_ids", []), own_lessons,
                       f"{loc}.prerequisite_lesson_ids", errors)
        status_counts = Counter()
        for index, item in rows(bank, "items", at, errors):
            loc = f"{at}.items[{index}]"
            remember(item, "item_id", all_items, loc, errors)
            objective = item.get("objective_id")
            if not isinstance(objective, str) or objective not in objectives:
                errors.append(f"{loc}.objective_id: unknown objective {display(objective)}")
            references(item.get("required_lesson_ids", []), own_lessons, f"{loc}.required_lesson_ids", errors)
            status = item.get("publication_status")
            if not isinstance(status, str) or status not in REVIEW_STATUSES:
                errors.append(f"{loc}.publication_status: invalid or missing status")
            else:
                status_counts[status] += 1
        if filename in previews:
            previews[filename]["statuses"] = status_counts
    for filename in modules:
        if filename not in reviews:
            warnings.append(f"{filename}.yaml: no canonical review bank")
    if not modules:
        errors.append("No canonical curriculum modules found")
    return previews, errors, warnings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--module", help="Display one exact canonical module ID; validate every module")
    parser.add_argument("--summary-only", action="store_true", help="Hide lesson/task title rows")
    args = parser.parse_args()
    read_errors = []
    modules = read_catalog(CONTENT / "modules", read_errors)
    reviews = read_catalog(CONTENT / "review", read_errors)
    previews, errors, warnings = inspect_catalog(modules, reviews)
    if args.module and args.module not in previews:
        parser.error("Unknown canonical module ID")
    for filename, preview in sorted(previews.items()):
        if args.module and filename != args.module:
            continue
        statuses = ", ".join(f"{status}={count}" for status, count in sorted(preview["statuses"].items()))
        print(f"\n{display(filename)}: {display(preview['title'])}")
        print(f"  {len(preview['lessons'])} lessons, {len(preview['tasks'])} tasks; "
              f"canonical review bank: {statuses or ('empty' if preview['review_available'] else 'missing')}")
        if not args.summary_only:
            for lid, title, count in preview["lessons"]:
                print(f"  Lesson {display(lid)} ({count} steps): {display(title)}")
            for tid, title, target in preview["tasks"]:
                print(f"    Task {display(tid)} -> {display(target or 'unlinked')}: {display(title)}")
    for warning in warnings:
        print("WARNING: " + display(warning))
    for error in [*read_errors, *errors]:
        print("BLOCKER: " + display(error))
    print(f"\n{len(previews)} modules; {len(read_errors) + len(errors)} structural blockers; "
          f"{len(warnings)} warnings. No files, database or approval state changed.")
    print("Draft supplements and translations are deliberately excluded; structural checks are not editorial approval.")
    return 1 if read_errors or errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
