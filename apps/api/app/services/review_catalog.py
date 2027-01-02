"""Explicit publication and prerequisite-scoped enrolment for authored items."""

import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import yaml
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.content.review_schema import validate_catalog
from app.core.config import get_settings
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    Lesson,
    ReviewItemVersion,
    ReviewState,
    UserLessonProgress,
)

REVIEW_DIR = Path(__file__).resolve().parents[1] / "content" / "review"


def is_current_published_item():
    """New selections use the newest published version, not an older eligible one."""
    newer = aliased(ReviewItemVersion)
    return and_(
        ReviewItemVersion.publication_status == "published",
        ~select(1).where(
            newer.item_id == ReviewItemVersion.item_id,
            newer.version > ReviewItemVersion.version,
            newer.publication_status == "published",
        ).exists(),
    )


async def available_objective_ids(session: AsyncSession, objective_ids: set[str],
                                  completed: set[str], *, code_enabled: bool) -> set[str]:
    """Return goals with at least one published item usable by this learner."""
    if not objective_ids:
        return set()
    rows = (await session.execute(select(
        ReviewItemVersion.objective_id,
        ReviewItemVersion.kind,
        ReviewItemVersion.required_lesson_ids,
    ).where(
        ReviewItemVersion.objective_id.in_(objective_ids),
        is_current_published_item(),
    ))).all()
    return {objective_id for objective_id, kind, required in rows
            if (code_enabled or kind != "code") and set(required) <= completed}


async def publish_module(session: AsyncSession, module_id: str, lesson_numbers: set[int] | None = None) -> int:
    """Publish a validated slice atomically. Never called from a GET or startup."""
    file = REVIEW_DIR / f"{module_id}.yaml"
    if not file.is_file():
        raise ValueError(f"No authored bank for {module_id}")
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    if data.get("module_id") != module_id:
        raise ValueError("Bank module ID mismatch")
    lesson_rows = (await session.execute(select(Lesson.id, Lesson.sequence).where(
        Lesson.node_id == module_id
    ))).all()
    known = {lesson_id for lesson_id, _ in lesson_rows}
    if lesson_numbers is not None:
        selected = {lesson_id for lesson_id, sequence in lesson_rows if sequence in lesson_numbers}
        if len(selected) != len(lesson_numbers):
            raise ValueError(f"Unknown lesson sequences: {lesson_numbers}")
        objective_ids = {o["id"] for o in data["objectives"] if o["lesson_id"] in selected}
        data = dict(data)
        data["objectives"] = [o for o in data["objectives"] if o["id"] in objective_ids]
        data["items"] = [i for i in data["items"] if i["objective_id"] in objective_ids]
    catalog = validate_catalog(data, known)
    if any(item.publication_status != "published" for item in catalog.items):
        raise ValueError("Selected lessons include items awaiting editorial publication")
    objective_ids = {objective.id for objective in catalog.objectives}
    existing_objectives = {objective.id: objective for objective in (await session.scalars(
        select(LearningObjective).where(LearningObjective.id.in_(objective_ids))
    )).all()}
    existing_items = list((await session.scalars(select(ReviewItemVersion).where(
        ReviewItemVersion.objective_id.in_(objective_ids)
    ))).all())
    by_key = {(item.item_id, item.version): item for item in existing_items}
    max_version = {}
    for item in existing_items:
        max_version[item.item_id] = max(max_version.get(item.item_id, 0), item.version)
    materially_changed: set[str] = set()
    created = 0
    for objective in catalog.objectives:
        existing = existing_objectives.get(objective.id)
        if existing is None:
            session.add(LearningObjective(
                id=objective.id, lesson_id=objective.lesson_id, title=objective.title,
                priority=objective.priority,
                prerequisite_lesson_ids=objective.prerequisite_lesson_ids,
                content_revision=catalog.catalog_revision,
            ))
            created += 1
        elif existing.content_revision == catalog.catalog_revision and (
            existing.title != objective.title or existing.prerequisite_lesson_ids != objective.prerequisite_lesson_ids
        ):
            raise ValueError(f"Published objective {objective.id} changed without revision")
        elif existing.content_revision < catalog.catalog_revision:
            if existing.prerequisite_lesson_ids != objective.prerequisite_lesson_ids:
                materially_changed.add(objective.id)
            existing.title = objective.title
            existing.priority = objective.priority
            existing.prerequisite_lesson_ids = objective.prerequisite_lesson_ids
    for item in catalog.items:
        body = item.model_dump(mode="json")
        semantic_hash = hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        existing = by_key.get((item.item_id, item.version))
        if existing is not None:
            if existing.semantic_hash != semantic_hash:
                raise ValueError(f"Published item {item.item_id} v{item.version} changed without a new version")
            continue
        if item.item_id in max_version:
            if item.version <= max_version[item.item_id]:
                raise ValueError(f"Published item {item.item_id} must increase its version")
            materially_changed.add(item.objective_id)
        session.add(ReviewItemVersion(
            item_id=item.item_id, version=item.version, objective_id=item.objective_id,
            kind=item.kind, variant_family_id=item.variant_family_id,
            prompt_markdown=item.prompt_markdown, response_spec={
                "options": [option.model_dump() for option in item.options] if item.options else None,
                "correct_option_id": item.correct_option_id,
                "expected_stdout": item.expected_stdout,
                "normalize_final_newline": item.kind == "predict_output",
                "starter_code": item.starter_code,
                "private_tests": [case.model_dump() for case in item.private_tests] if item.private_tests else None,
                "function_name": item.function_name,
            }, rubric=[criterion.model_dump() for criterion in item.rubric],
            reference_answer=item.reference_answer, explanation=item.explanation,
            required_lesson_ids=item.required_lesson_ids,
            estimated_seconds=item.estimated_seconds,
            practice_only=item.practice_only,
            publication_status=item.publication_status, semantic_hash=semantic_hash,
            runtime_version=item.runtime_version, source_type=item.source_type,
            source_id=item.source_id, owner_user_id=item.owner_user_id,
        ))
        created += 1
    for objective_id in materially_changed:
        existing_objectives[objective_id].content_revision = catalog.catalog_revision
    for lesson_id in {objective.lesson_id for objective in catalog.objectives if objective.lesson_id}:
        existing = await session.get(CatalogLessonPublication, lesson_id)
        if existing is None:
            session.add(CatalogLessonPublication(
                lesson_id=lesson_id, catalog_revision=catalog.catalog_revision,
                editorial_status="published", published_at=datetime.now(UTC),
            ))
        elif existing.catalog_revision < catalog.catalog_revision:
            existing.catalog_revision = catalog.catalog_revision
            existing.editorial_status = "published"
            existing.published_at = datetime.now(UTC)
    await session.commit()
    return created


async def enrol_user(session: AsyncSession, user_id: str, now: datetime | None = None) -> int:
    """Enrol only goals whose exact prerequisite lessons are completed."""
    now = now or datetime.now(UTC)
    completed = set((await session.scalars(select(UserLessonProgress.lesson_id).where(
        UserLessonProgress.user_id == user_id,
        UserLessonProgress.is_completed.is_(True),
    ))).all())
    objectives = list((await session.scalars(
        select(LearningObjective).join(
            CatalogLessonPublication,
            CatalogLessonPublication.lesson_id == LearningObjective.lesson_id,
        ).where(CatalogLessonPublication.editorial_status == "published",
                LearningObjective.owner_user_id.is_(None))
    )).all())
    objectives.extend((await session.scalars(select(LearningObjective).where(
        LearningObjective.owner_user_id == user_id,
    ))).all())
    existing_states = {state.objective_id: state for state in (await session.scalars(select(ReviewState).where(
        ReviewState.user_id == user_id
    ))).all()}
    ready = [objective for objective in objectives if objective.id not in existing_states
             and objective.owner_user_id in (None, user_id)
             and set(objective.prerequisite_lesson_ids) <= completed]
    revised = [objective for objective in objectives
               if objective.id in existing_states
               and objective.content_revision > existing_states[objective.id].active_content_revision
               and existing_states[objective.id].status != "suspended"
               and set(objective.prerequisite_lesson_ids) <= completed]
    available_ids = await available_objective_ids(
        session, {objective.id for objective in [*ready, *revised]}, completed,
        code_enabled=get_settings().retention_code_enabled,
    )
    for objective in revised:
        if objective.id not in available_ids:
            continue
        state = existing_states[objective.id]
        state.active_content_revision = objective.content_revision
        state.due_at = now
        state.due_cycle = str(uuid4())
        state.status = "scheduled"
        state.reason = "Оновлений матеріал потребує повторної перевірки"
    created = 0
    for objective in ready:
        if objective.id not in available_ids:
            continue
        session.add(ReviewState(
            user_id=user_id, objective_id=objective.id,
            active_content_revision=objective.content_revision,
            due_at=now, status="new",
            reason="Власна нотатка" if objective.owner_user_id else "learned lesson",
            origin="note" if objective.owner_user_id else "native",
        ))
        created += 1
    if created:
        await session.flush()
    return created
