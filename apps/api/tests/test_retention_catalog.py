import re
import uuid
from contextlib import redirect_stdout
from copy import deepcopy
from datetime import UTC, datetime
from io import StringIO
from pathlib import Path

import pytest
import yaml
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.content.review_schema import ReviewCatalog, validate_catalog
from app.db.base import Base
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    Lesson,
    ReviewItemVersion,
    ReviewState,
    RoadmapNode,
    UserLessonProgress,
)
from app.db.session import SessionLocal
from app.services.review_catalog import enrol_user, publish_module
from app.services.review_session import retention_home


@pytest.mark.asyncio
async def test_material_catalog_revision_requeues_only_affected_goal(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A new item version requires verification without resetting unrelated history."""
    from app.services import review_catalog

    source = review_catalog.REVIEW_DIR / "python-core.yaml"
    bank = yaml.safe_load(source.read_text(encoding="utf-8"))
    bank_file = tmp_path / "python-core.yaml"
    bank_file.write_text(yaml.safe_dump(bank, allow_unicode=True), encoding="utf-8")
    monkeypatch.setattr(review_catalog, "REVIEW_DIR", tmp_path)
    engine = create_async_engine(f"sqlite+aiosqlite:///{(tmp_path / 'catalog.db').as_posix()}")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    now = datetime(2026, 11, 1, tzinfo=UTC)
    user_id = f"revised-bank-{uuid.uuid4()}"
    try:
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add(RoadmapNode(id="python-core", title="Python", summary="Intro", sequence=1,
                               estimated_hours=1, prerequisites=[], market_relevance="Intro"))
            db.add(Lesson(id="lesson-python-core-1", node_id="python-core", title="First",
                          outcome="Learn", content_markdown="Content", sequence=1))
            await db.commit()
            await review_catalog.publish_module(db, "python-core", lesson_numbers={1})
            db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                      is_completed=True, completed_at=now))
            revised = ReviewState(user_id=user_id, objective_id="pc-1-conversion",
                                  active_content_revision=1, due_at=now.replace(year=2027),
                                  due_cycle="old-cycle", repetitions=3, status="scheduled")
            unchanged = ReviewState(user_id=user_id, objective_id="pc-1-division",
                                    active_content_revision=1, due_at=now.replace(year=2027),
                                    due_cycle="unchanged-cycle", repetitions=2, status="scheduled")
            db.add_all([revised, unchanged])
            await db.commit()
            bank["catalog_revision"] = 2
            changed = next(item for item in bank["items"] if item["item_id"] == "pc-1-conversion-a")
            changed["version"] = 2
            changed["prompt_markdown"] += "\n\nПоясніть на прикладі."
            cosmetic = next(objective for objective in bank["objectives"]
                            if objective["id"] == "pc-1-division")
            cosmetic["title"] += " — оновлена назва"
            bank_file.write_text(yaml.safe_dump(bank, allow_unicode=True), encoding="utf-8")
            await review_catalog.publish_module(db, "python-core", lesson_numbers={1})
            assert (await db.get(LearningObjective, "pc-1-conversion")).content_revision == 2
            unchanged_objective = await db.get(LearningObjective, "pc-1-division")
            assert unchanged_objective.content_revision == 1
            assert unchanged_objective.title.endswith("оновлена назва")
            await review_catalog.enrol_user(db, user_id, now)
            await db.refresh(revised)
            await db.refresh(unchanged)
            assert revised.active_content_revision == 2
            assert revised.due_at.replace(tzinfo=UTC) == now
            assert revised.due_cycle != "old-cycle" and revised.repetitions == 3
            assert unchanged.active_content_revision == 1
            assert unchanged.due_cycle == "unchanged-cycle" and unchanged.repetitions == 2
            versions = list((await db.scalars(select(ReviewItemVersion).where(
                ReviewItemVersion.item_id == "pc-1-conversion-a"))).all())
            assert {item.version for item in versions} == {1, 2}
    finally:
        await engine.dispose()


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


@pytest.mark.asyncio
async def test_quarantined_items_do_not_enrol_or_advertise_review() -> None:
    user_id = f"quarantined-bank-{uuid.uuid4()}"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=datetime.now(UTC)))
        objective_ids = select(LearningObjective.id).where(
            LearningObjective.lesson_id == "lesson-python-core-1")
        items = list((await db.scalars(select(ReviewItemVersion).where(
            ReviewItemVersion.objective_id.in_(objective_ids)
        ))).all())
        assert items
        for item in items:
            item.publication_status = "quarantined"
        await db.flush()
        home = await retention_home(db, user_id)
        created = await enrol_user(db, user_id)
        assert home["new_count"] == 0
        assert created == 0
        await db.rollback()


def test_curriculum_coverage_distinguishes_canonical_bank_and_editor_drafts() -> None:
    content_dir = Path(__file__).parents[1] / "app/content"
    matrix = (Path(__file__).parents[3] / "docs/retention-content-matrix.md").read_text(encoding="utf-8")
    curriculum = {}
    for file in (content_dir / "modules").glob("*.yaml"):
        module = yaml.safe_load(file.read_text(encoding="utf-8"))
        curriculum[module["id"]] = {lesson["id"] for lesson in module["lessons"]}
    banks = {}
    for file in (content_dir / "review").glob("*.yaml"):
        bank = yaml.safe_load(file.read_text(encoding="utf-8"))
        banks[bank["module_id"]] = bank
    assert len(curriculum) == 9
    assert set(banks) == set(curriculum)
    assert sum(map(len, curriculum.values())) == 96
    pending = {f"lesson-ai-{number}" for number in range(10, 15)}
    canonical_count = 0
    published_count = 0
    for module_id, known in curriculum.items():
        parsed = validate_catalog(banks[module_id], known)
        covered = {objective.lesson_id for objective in parsed.objectives}
        assert covered == (known - pending if module_id == "ai-backend" else known)
        canonical_count += len(covered)
        published_count += sum(item.publication_status == "published" for item in parsed.items)
        for objective in parsed.objectives:
            assert re.search(rf"`{re.escape(objective.id)}-a/b(?:/c)?`", matrix), objective.id
    assert canonical_count == 91
    assert published_count == 55

    # The five additional lessons have complete proposed coverage, but only in
    # the non-runtime editor supplement. It cannot count as published coverage.
    draft_path = Path(__file__).parents[3] / "docs/review-drafts/ai-backend.yaml"
    draft = ReviewCatalog.model_validate(yaml.safe_load(draft_path.read_text(encoding="utf-8")))
    assert draft.module_id == "ai-backend"
    assert {objective.lesson_id for objective in draft.objectives} == pending
    assert len(draft.objectives) == 15 and len(draft.items) == 30
    assert all(item.publication_status == "draft" for item in draft.items)
    assert not {objective.id for objective in draft.objectives} & {
        objective["id"] for objective in banks["ai-backend"]["objectives"]
    }
    assert not {item.item_id for item in draft.items} & {
        item["item_id"] for item in banks["ai-backend"]["items"]
    }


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


def test_problem_solving_nine_lessons_have_concrete_choice_and_recall_pairs() -> None:
    file = Path(__file__).parents[1] / "app/content/review/problem-solving.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    parsed = validate_catalog(bank, {f"lesson-algo-{number}" for number in range(1, 10)})
    assert len(parsed.objectives) == 27
    assert len(parsed.items) == 54
    assert {objective.lesson_id for objective in parsed.objectives} == {
        f"lesson-algo-{number}" for number in range(1, 10)
    }
    assert {item.publication_status for item in parsed.items} == {"validated"}
    for objective in parsed.objectives:
        variants = [item for item in parsed.items if item.objective_id == objective.id]
        assert {item.kind for item in variants} == {"choice", "short_answer"}
        assert all(item.source_id == objective.lesson_id for item in variants)
        assert all(set(item.required_lesson_ids) == set(objective.prerequisite_lesson_ids)
                   for item in variants)
        choice = next(item for item in variants if item.kind == "choice")
        assert all(option.misconception for option in choice.options
                   if option.option_id != choice.correct_option_id)


def test_web_api_nine_lessons_have_offline_choice_and_recall_pairs() -> None:
    file = Path(__file__).parents[1] / "app/content/review/web-api.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    parsed = validate_catalog(bank, {f"lesson-webapi-{number}" for number in range(1, 10)})
    assert len(parsed.objectives) == 29
    assert len(parsed.items) == 58
    assert {objective.lesson_id for objective in parsed.objectives} == {
        f"lesson-webapi-{number}" for number in range(1, 10)
    }
    assert {item.publication_status for item in parsed.items} == {"validated"}
    for objective in parsed.objectives:
        variants = [item for item in parsed.items if item.objective_id == objective.id]
        assert {item.kind for item in variants} == {"choice", "short_answer"}
        assert all(item.source_id == objective.lesson_id for item in variants)
        assert all(set(item.required_lesson_ids) == set(objective.prerequisite_lesson_ids)
                   for item in variants)
        choice = next(item for item in variants if item.kind == "choice")
        assert all(option.misconception for option in choice.options
                   if option.option_id != choice.correct_option_id)


def test_postgresql_nine_lessons_use_authored_sql_questions_without_sql_runner() -> None:
    file = Path(__file__).parents[1] / "app/content/review/postgresql.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    parsed = validate_catalog(bank, {f"lesson-pg-{number}" for number in range(1, 10)})
    assert len(parsed.objectives) == 30
    assert len(parsed.items) == 60
    assert {objective.lesson_id for objective in parsed.objectives} == {
        f"lesson-pg-{number}" for number in range(1, 10)
    }
    assert {item.publication_status for item in parsed.items} == {"validated"}
    for objective in parsed.objectives:
        variants = [item for item in parsed.items if item.objective_id == objective.id]
        assert {item.kind for item in variants} == {"choice", "short_answer"}
        assert objective.lesson_id in objective.prerequisite_lesson_ids
        assert all(item.source_id == objective.lesson_id for item in variants)
        assert all(set(item.required_lesson_ids) == set(objective.prerequisite_lesson_ids)
                   for item in variants)
        choice = next(item for item in variants if item.kind == "choice")
        assert all(option.misconception for option in choice.options
                   if option.option_id != choice.correct_option_id)


def test_async_architecture_nine_lessons_have_offline_scenario_pairs() -> None:
    file = Path(__file__).parents[1] / "app/content/review/async-architecture.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    parsed = validate_catalog(bank, {f"lesson-async-{number}" for number in range(1, 10)})
    assert len(parsed.objectives) == 27
    assert len(parsed.items) == 54
    assert {objective.lesson_id for objective in parsed.objectives} == {
        f"lesson-async-{number}" for number in range(1, 10)
    }
    assert {item.publication_status for item in parsed.items} == {"validated"}
    for objective in parsed.objectives:
        variants = [item for item in parsed.items if item.objective_id == objective.id]
        assert {item.kind for item in variants} == {"choice", "short_answer"}
        assert objective.lesson_id in objective.prerequisite_lesson_ids
        assert all(item.source_id == objective.lesson_id for item in variants)
        assert all(set(item.required_lesson_ids) == set(objective.prerequisite_lesson_ids)
                   for item in variants)
        choice = next(item for item in variants if item.kind == "choice")
        assert all(option.misconception for option in choice.options
                   if option.option_id != choice.correct_option_id)


def test_delivery_security_nine_lessons_have_safe_offline_scenario_pairs() -> None:
    file = Path(__file__).parents[1] / "app/content/review/delivery-security.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    parsed = validate_catalog(bank, {f"lesson-delivery-{number}" for number in range(1, 10)})
    assert len(parsed.objectives) == 27
    assert len(parsed.items) == 54
    assert {objective.lesson_id for objective in parsed.objectives} == {
        f"lesson-delivery-{number}" for number in range(1, 10)
    }
    assert {item.publication_status for item in parsed.items} == {"validated"}
    for objective in parsed.objectives:
        variants = [item for item in parsed.items if item.objective_id == objective.id]
        assert {item.kind for item in variants} == {"choice", "short_answer"}
        assert objective.lesson_id in objective.prerequisite_lesson_ids
        assert all(item.source_id == objective.lesson_id for item in variants)
        assert all(set(item.required_lesson_ids) == set(objective.prerequisite_lesson_ids)
                   for item in variants)
        choice = next(item for item in variants if item.kind == "choice")
        assert all(option.misconception for option in choice.options
                   if option.option_id != choice.correct_option_id)


def test_ai_backend_nine_lessons_have_offline_reference_pairs() -> None:
    file = Path(__file__).parents[1] / "app/content/review/ai-backend.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    parsed = validate_catalog(bank, {f"lesson-ai-{number}" for number in range(1, 10)})
    assert len(parsed.objectives) == 27
    assert len(parsed.items) == 54
    assert {objective.lesson_id for objective in parsed.objectives} == {
        f"lesson-ai-{number}" for number in range(1, 10)
    }
    assert {item.publication_status for item in parsed.items} == {"validated"}
    for objective in parsed.objectives:
        variants = [item for item in parsed.items if item.objective_id == objective.id]
        assert {item.kind for item in variants} == {"choice", "short_answer"}
        assert objective.lesson_id in objective.prerequisite_lesson_ids
        assert all(item.source_id == objective.lesson_id for item in variants)
        assert all(set(item.required_lesson_ids) == set(objective.prerequisite_lesson_ids)
                   for item in variants)
        choice = next(item for item in variants if item.kind == "choice")
        assert all(option.misconception for option in choice.options
                   if option.option_id != choice.correct_option_id)


def test_portfolio_job_nine_lessons_have_evidence_based_scenario_pairs() -> None:
    file = Path(__file__).parents[1] / "app/content/review/portfolio-job.yaml"
    bank = yaml.safe_load(file.read_text(encoding="utf-8"))
    parsed = validate_catalog(bank, {f"lesson-portfolio-{number}" for number in range(1, 10)})
    assert len(parsed.objectives) == 27
    assert len(parsed.items) == 54
    assert {objective.lesson_id for objective in parsed.objectives} == {
        f"lesson-portfolio-{number}" for number in range(1, 10)
    }
    assert {item.publication_status for item in parsed.items} == {"validated"}
    for objective in parsed.objectives:
        variants = [item for item in parsed.items if item.objective_id == objective.id]
        assert {item.kind for item in variants} == {"choice", "short_answer"}
        assert objective.lesson_id in objective.prerequisite_lesson_ids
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
