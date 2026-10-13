import re
from contextlib import redirect_stdout
from copy import deepcopy
from io import StringIO
from pathlib import Path

import pytest
import yaml
from sqlalchemy import select

from app.content.review_schema import validate_catalog
from app.db.models import CatalogLessonPublication
from app.db.session import SessionLocal
from app.services.review_catalog import publish_module


@pytest.fixture
def catalog() -> dict:
    return {
        "module_id": "python-core",
        "catalog_revision": 1,
        "objectives": [
            {"id": f"obj-{index}", "lesson_id": "lesson-python-core-1",
             "title": f"Goal {index}", "priority": index,
             "prerequisite_lesson_ids": ["lesson-python-core-1"]}
            for index in range(3)
        ],
        "items": [
            {"item_id": f"item-{objective}-{variant}", "version": 1,
             "objective_id": f"obj-{objective}", "kind": "short_answer",
             "variant_family_id": f"family-{objective}",
             "prompt_markdown": f"Explain case {variant} for goal {objective}",
             "reference_answer": "A concrete answer", "explanation": "Why it works",
             "rubric": [{"criterion_id": "reason", "description": "Gives the reason"}],
             "required_lesson_ids": ["lesson-python-core-1"], "estimated_seconds": 90,
             "publication_status": "published", "source_type": "lesson",
             "source_id": "lesson-python-core-1"}
            for objective in range(3) for variant in range(2)
        ],
    }


def test_valid_catalog(catalog: dict) -> None:
    validated = validate_catalog(catalog, {"lesson-python-core-1"})
    assert len(validated.items) == 6


def test_authored_bank_covers_all_nineteen_python_lessons() -> None:
    file = Path(__file__).parents[1] / "app/content/review/python-core.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    known = {f"lesson-python-core-{number}" for number in range(1, 20)}
    validated = validate_catalog(bank, known)
    assert len(validated.objectives) == 57
    assert len(validated.items) == 117
    assert {item.kind for item in validated.items} >= {"predict_output", "choice", "short_answer", "code"}


def test_pilot_reference_examples_match_declared_behavior() -> None:
    file = Path(__file__).parents[1] / "app/content/review/python-core.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    for item in bank["items"]:
        if item["kind"] == "predict_output":
            match = re.search(r"```python\n(.*?)\n```", item["prompt_markdown"], flags=re.DOTALL)
            assert match, item["item_id"]
            output = StringIO()
            with redirect_stdout(output):
                exec(compile(match.group(1), item["item_id"], "exec"), {})
            assert output.getvalue() == item["expected_stdout"], item["item_id"]
            assert item["reference_answer"] == output.getvalue().removesuffix("\n"), item["item_id"]
        elif item["kind"] == "code":
            namespace: dict = {}
            exec(compile(item["reference_answer"], item["item_id"], "exec"), namespace)
            function = namespace[item["function_name"]]
            for case in item["private_tests"]:
                assert function(*case["args"]) == case["expected"], (item["item_id"], case["label"])


def test_standalone_note_may_have_no_course_prerequisite() -> None:
    bank = {"module_id": "personal", "catalog_revision": 1,
            "objectives": [{"id": "note-goal", "lesson_id": None, "owner_user_id": "owner",
                            "title": "My note", "priority": 0, "prerequisite_lesson_ids": []}],
            "items": [{"item_id": "note-item", "version": 1, "objective_id": "note-goal",
                       "kind": "short_answer", "variant_family_id": "note-family",
                       "prompt_markdown": "What is the example?", "reference_answer": "Example",
                       "explanation": "Example", "rubric": [{"criterion_id": "example", "description": "Example"}],
                       "required_lesson_ids": [], "estimated_seconds": 60,
                       "publication_status": "published", "source_type": "note", "source_id": "note-id",
                       "owner_user_id": "owner"}]}
    assert len(validate_catalog(bank, set()).items) == 1


def test_choice_reference_must_equal_assigned_correct_option() -> None:
    file = Path(__file__).parents[1] / "app/content/review/python-core.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    choice = next(item for item in bank["items"] if item["kind"] == "choice")
    choice["reference_answer"] = "A plausible but different answer"
    with pytest.raises(ValueError, match="reference_answer"):
        validate_catalog(bank, {f"lesson-python-core-{number}" for number in range(1, 20)})


def test_practice_code_accepts_an_alternative_loop_solution() -> None:
    file = Path(__file__).parents[1] / "app/content/review/python-core.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    item = next(item for item in bank["items"] if item["item_id"] == "pc-5-comprehension-c")
    assert item["practice_only"] is True and item["estimated_seconds"] > 180
    alternative = (
        "def even_squares(values: list[int]) -> list[int]:\n"
        "    result = []\n"
        "    for value in values:\n"
        "        if value % 2 == 0:\n"
        "            result.append(value ** 2)\n"
        "    return result\n"
    )
    namespace: dict = {}
    exec(compile(alternative, "alternate-even-squares", "exec"), namespace)
    for case in item["private_tests"]:
        values = list(case["args"][0])
        assert namespace["even_squares"](values) == case["expected"]
        assert values == case["args"][0]
    variadic = next(item for item in bank["items"] if item["item_id"] == "pc-11-variadic-c")
    namespace = {}
    exec(compile("def sum_positive(*values):\n    total = 0\n    for value in values:\n        if value > 0:\n            total += value\n    return total\n",
                 "alternate-sum-positive", "exec"), namespace)
    for case in variadic["private_tests"]:
        assert namespace["sum_positive"](*case["args"]) == case["expected"]
    route = next(item for item in bank["items"] if item["item_id"] == "pc-18-sequence-c")
    namespace = {}
    exec(compile("def route(command):\n    if len(command) == 3 and command[0] == 'move' and type(command[1]) is int and type(command[2]) is int:\n        return f'{command[1]},{command[2]}'\n    return 'invalid'\n",
                 "alternate-route", "exec"), namespace)
    for case in route["private_tests"]:
        assert namespace["route"](*case["args"]) == case["expected"]


def test_advanced_objectives_and_items_require_relevant_prior_lessons() -> None:
    file = Path(__file__).parents[1] / "app/content/review/python-core.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    required = {
        14: {13, 14}, 15: {13, 14, 15}, 16: {10, 16},
        17: {9, 17}, 18: {3, 18}, 19: {19},
    }
    for objective in bank["objectives"]:
        number = int(objective["lesson_id"].rsplit("-", 1)[-1])
        if number in required:
            expected = {f"lesson-python-core-{index}" for index in required[number]}
            assert set(objective["prerequisite_lesson_ids"]) == expected
            for item in bank["items"]:
                if item["objective_id"] == objective["id"]:
                    assert set(item["required_lesson_ids"]) == expected


@pytest.mark.asyncio
async def test_validated_bank_is_not_publishable() -> None:
    async with SessionLocal() as db:
        with pytest.raises(ValueError, match="awaiting editorial"):
            await publish_module(db, "python-core", lesson_numbers={10})
        assert await db.scalar(select(CatalogLessonPublication).where(
            CatalogLessonPublication.lesson_id == "lesson-python-core-10")) is None


def test_engineering_habits_nine_lessons_have_authored_pairs() -> None:
    file = Path(__file__).parents[1] / "app/content/review/engineering-habits.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    parsed = validate_catalog(bank, {f"lesson-habits-{number}" for number in range(1, 10)})
    assert len(parsed.objectives) == 27
    assert len(parsed.items) == 54
    assert {item.publication_status for item in parsed.items} == {"validated"}
    for objective in parsed.objectives:
        assert objective.lesson_id in objective.prerequisite_lesson_ids
        variants = [item for item in parsed.items if item.objective_id == objective.id]
        assert {item.kind for item in variants} == {"choice", "short_answer"}
        assert all(item.source_id == objective.lesson_id for item in variants)
        assert all(set(item.required_lesson_ids) == set(objective.prerequisite_lesson_ids)
                   for item in variants)
        choice = next(item for item in variants if item.kind == "choice")
        assert all(option.misconception for option in choice.options
                   if option.option_id != choice.correct_option_id)


@pytest.mark.asyncio
async def test_engineering_habits_validated_lessons_cannot_be_published() -> None:
    async with SessionLocal() as db:
        with pytest.raises(ValueError, match="awaiting editorial"):
            await publish_module(db, "engineering-habits", lesson_numbers={1})


@pytest.mark.parametrize(
    "change",
    [
        lambda c: c["objectives"][0].update(lesson_id="unknown"),
        lambda c: c["items"][0].update(reference_answer=" "),
        lambda c: c["items"][0].update(estimated_seconds=29),
        lambda c: c["items"][0].update(version=0),
        lambda c: c["items"][0].update(required_lesson_ids=["unknown"]),
        lambda c: c["items"][0].update(rubric=[{"criterion_id": "x", "description": "x"}] * 2),
        lambda c: c["items"].pop(),
        lambda c: c["items"][0].update(kind="code", runtime_version="3.99", private_tests=[{"expected": 1}]),
        lambda c: c["items"][0].update(kind="choice", options=[{"option_id": "a", "text": "same"}] * 3, correct_option_id="a"),
    ],
)
def test_invalid_catalog_rejected(catalog: dict, change) -> None:
    bad = deepcopy(catalog)
    change(bad)
    with pytest.raises(ValueError):
        validate_catalog(bad, {"lesson-python-core-1"})
