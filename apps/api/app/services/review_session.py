"""Deterministic daily route planner.  No DB, clock, or network side effects."""

import hashlib
import json
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas.retention import (
    AttemptCreate,
    DisputeInput,
    DraftUpdate,
    EffortInput,
    PracticeRunInput,
    PracticeSessionCreate,
    ReevaluateInput,
    SelfCheckInput,
)
from app.core.config import get_settings
from app.db.models import (
    CatalogLessonPublication,
    CycleFinalization,
    LearningObjective,
    Lesson,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewEvent,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    RewardClaim,
    RoadmapNode,
    SessionStep,
    UserLessonProgress,
)
from app.services.practice_follow_up import practice_follow_up_objectives
from app.services.review_catalog import (
    available_objective_ids,
    enrol_user,
    is_current_published_item,
)
from app.services.review_evaluation import EvaluationResult, evaluate_answer


@dataclass(frozen=True)
class Candidate:
    state_id: str
    objective_id: str
    item_id: str
    item_version: int
    due_at: datetime
    status: str
    consecutive_failures: int
    missed_selection_count: int
    kind: str
    estimated_seconds: int


@dataclass(frozen=True)
class PlannedRoute:
    steps: tuple[Candidate, ...]
    predicted_seconds: int
    deferred_objective_ids: tuple[str, ...]


def priority(candidate: Candidate, now: datetime) -> int:
    overdue_days = max(0, int((now - candidate.due_at).total_seconds() // 86400))
    return (4 * min(overdue_days, 30)
            + 8 * min(candidate.consecutive_failures, 3)
            + 3 * min(candidate.missed_selection_count, 10))


def plan_daily(candidates: list[Candidate], now: datetime, budget_seconds: int) -> PlannedRoute:
    if budget_seconds not in (600, 900):
        raise ValueError("Daily budget must be 600 or 900 seconds")
    due = [candidate for candidate in candidates if candidate.status != "new" and candidate.due_at <= now]
    fresh = [candidate for candidate in candidates if candidate.status == "new"]
    due.sort(key=lambda c: (-priority(c, now), c.due_at, c.objective_id, c.item_id))
    fresh.sort(key=lambda c: (-priority(c, now), c.objective_id, c.item_id))
    if any((now - candidate.due_at).total_seconds() > 7 * 86400 for candidate in due):
        fresh = []
    pools = (due, fresh)
    selected: list[Candidate] = []
    selected_ids: set[str] = set()
    cost = 120  # finish/feedback reserve
    code_count = 0
    new_count = 0
    for pool_number, pool in enumerate(pools):
        remaining = list(pool)
        while remaining and len(selected) < 12:
            feasible = [candidate for candidate in remaining
                        if candidate.objective_id not in selected_ids
                        and cost + candidate.estimated_seconds <= budget_seconds
                        and (candidate.kind != "code" or code_count == 0)
                        and (pool_number == 0 or new_count < 2)]
            if not feasible:
                break
            # Diversify only within the same due/new priority pool, and only
            # when a different kind still fits the remaining budget.
            if len(selected) >= 2 and selected[-1].kind == selected[-2].kind:
                diverse = [candidate for candidate in feasible if candidate.kind != selected[-1].kind]
                chosen = diverse[0] if diverse else feasible[0]
            else:
                chosen = feasible[0]
            selected.append(chosen)
            selected_ids.add(chosen.objective_id)
            cost += chosen.estimated_seconds
            code_count += chosen.kind == "code"
            new_count += pool_number == 1
            remaining.remove(chosen)
    deferred = tuple(candidate.objective_id for candidate in due if candidate.objective_id not in selected_ids)
    return PlannedRoute(tuple(selected), cost, deferred)


def can_retry(original_step_id: str, finished_step_ids: list[str], retry_count: int) -> bool:
    """A retry requires two *other* finished steps and at most two total retries."""
    return retry_count < 2 and len({step for step in finished_step_ids if step != original_step_id}) >= 2


def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


async def retention_home(db: AsyncSession, user_id: str, now: datetime | None = None) -> dict:
    now = now or datetime.now(UTC)
    states = list((await db.scalars(select(ReviewState).where(ReviewState.user_id == user_id))).all())
    completed = set((await db.scalars(select(UserLessonProgress.lesson_id).where(
        UserLessonProgress.user_id == user_id, UserLessonProgress.is_completed.is_(True)
    ))).all())
    published_lessons = set((await db.scalars(select(CatalogLessonPublication.lesson_id).where(
        CatalogLessonPublication.editorial_status == "published"
    ))).all())
    available = await _eligible_items_for_context(
        db, user_id, now, [state for state in states if state.status in _ELIGIBLE_STATE_STATUSES],
        completed, published_lessons,
    )
    published_objectives = list((await db.scalars(select(LearningObjective).where(
        LearningObjective.lesson_id.in_(completed & published_lessons)
    ))).all()) if completed & published_lessons else []
    quiz_rows = (await db.execute(select(
        Lesson.node_id, ReviewItemVersion.objective_id,
        LearningObjective.prerequisite_lesson_ids, ReviewItemVersion.required_lesson_ids,
    ).join(
        LearningObjective, ReviewItemVersion.objective_id == LearningObjective.id,
    ).join(Lesson, LearningObjective.lesson_id == Lesson.id).where(
        Lesson.id.in_(completed & published_lessons),
        LearningObjective.owner_user_id.is_(None),
        ReviewItemVersion.kind == "choice",
        ReviewItemVersion.owner_user_id.is_(None),
        is_current_published_item(),
    ))).all() if completed & published_lessons else []
    quiz_modules: dict[str, set[str]] = {}
    for module_id, objective_id, objective_required, item_required in quiz_rows:
        if set(objective_required) <= completed and set(item_required) <= completed:
            quiz_modules.setdefault(module_id, set()).add(objective_id)
    module_titles = dict((await db.execute(select(RoadmapNode.id, RoadmapNode.title).where(
        RoadmapNode.id.in_(quiz_modules)
    ))).all()) if quiz_modules else {}
    enrolled_ids = {state.objective_id for state in states}
    unenrolled = [objective for objective in published_objectives
                  if objective.id not in enrolled_ids
                  and objective.owner_user_id in (None, user_id)
                  and set(objective.prerequisite_lesson_ids) <= completed]
    ready_unenrolled = len(await available_objective_ids(
        db, {objective.id for objective in unenrolled}, completed,
        code_enabled=get_settings().retention_code_enabled,
    ))
    uncovered = len(completed - published_lessons)
    active = await db.scalar(select(ReviewSession).where(
        ReviewSession.user_id == user_id, ReviewSession.mode == "daily",
        ReviewSession.status.in_(["active", "paused"]),
    ).order_by(ReviewSession.started_at.desc()))
    active_practice = await db.scalar(select(ReviewSession).where(
        ReviewSession.user_id == user_id, ReviewSession.mode == "practice",
        ReviewSession.status.in_(["active", "paused"]),
    ).order_by(ReviewSession.started_at.desc()))
    recent_completed = await db.scalar(select(ReviewSession).where(
        ReviewSession.user_id == user_id, ReviewSession.status == "completed",
    ).order_by(ReviewSession.updated_at.desc()))
    future = [candidate.due_at for candidate in available
              if candidate.status != "new" and candidate.due_at > now]
    result = {
        "due_count": sum(candidate.status != "new" and candidate.due_at <= now for candidate in available),
        "new_count": sum(candidate.status == "new" for candidate in available) + ready_unenrolled,
        "next_due_at": min(future).isoformat() if future else None,
        "active_session_id": active.id if active else None,
        "active_practice_session_id": active_practice.id if active_practice else None,
        "recent_completed_session_id": recent_completed.id if recent_completed else None,
        "coverage_limitations": (
            f"Матеріали повторення для {uncovered} пройдених уроків готуються."
            if uncovered else "Питання доступні лише для пройдених уроків з перевіреним банком."
        ),
        "completed_lesson_count": len(completed),
        "uncovered_completed_lessons": uncovered,
        "quiz_modules": [{"module_id": module_id,
                          "title": module_titles.get(module_id, module_id),
                          "question_count": len(objectives)}
                         for module_id, objectives in sorted(quiz_modules.items())],
        "code_available": get_settings().retention_code_enabled,
    }
    return result


_ELIGIBLE_STATE_STATUSES = ("new", "scheduled", "relearning")


async def _eligible_items(db: AsyncSession, user_id: str, now: datetime,
                          *, require_fresh_variant: bool = False,
                          include_practice_only: bool = False) -> list[Candidate]:
    states = list((await db.scalars(select(ReviewState).where(
        ReviewState.user_id == user_id,
        ReviewState.status.in_(_ELIGIBLE_STATE_STATUSES),
    ))).all())
    if not states:
        return []
    completed = set((await db.scalars(select(UserLessonProgress.lesson_id).where(
        UserLessonProgress.user_id == user_id, UserLessonProgress.is_completed.is_(True)
    ))).all())
    published_lessons = set((await db.scalars(select(CatalogLessonPublication.lesson_id).where(
        CatalogLessonPublication.editorial_status == "published",
    ))).all())
    return await _eligible_items_for_context(
        db, user_id, now, states, completed, published_lessons,
        require_fresh_variant=require_fresh_variant, include_practice_only=include_practice_only,
    )


async def _eligible_items_for_context(
    db: AsyncSession, user_id: str, now: datetime, states: list[ReviewState],
    completed: set[str], published_lessons: set[str], *,
    require_fresh_variant: bool = False, include_practice_only: bool = False,
) -> list[Candidate]:
    """Reuse the caller's per-request state, never load answer or test payloads for planning."""
    if not states:
        return []
    objective_ids = [state.objective_id for state in states]
    objectives = {objective.id: objective for objective in (await db.scalars(
        select(LearningObjective).where(LearningObjective.id.in_(objective_ids))
    )).all()}
    versions = (await db.execute(select(
        ReviewItemVersion.objective_id, ReviewItemVersion.item_id, ReviewItemVersion.version,
        ReviewItemVersion.required_lesson_ids, ReviewItemVersion.practice_only,
        ReviewItemVersion.kind, ReviewItemVersion.estimated_seconds,
    ).where(
        ReviewItemVersion.objective_id.in_(objective_ids),
        is_current_published_item(),
    ).order_by(ReviewItemVersion.item_id, ReviewItemVersion.version.desc()))).all()
    items_by_objective: dict[str, list] = {}
    for item in versions:
        items_by_objective.setdefault(item.objective_id, []).append(item)
    recent_cutoff = now - timedelta(days=7)
    recent_items = set((await db.scalars(select(RetentionAttempt.item_id).where(
        RetentionAttempt.user_id == user_id,
        RetentionAttempt.submitted_at >= recent_cutoff,
    ).distinct())).all())
    code_enabled = get_settings().retention_code_enabled
    candidates = []
    for state in states:
        objective = objectives.get(state.objective_id)
        if objective is None or not set(objective.prerequisite_lesson_ids) <= completed:
            continue
        if objective.owner_user_id is None and objective.lesson_id not in published_lessons:
            continue
        if objective.owner_user_id is not None and objective.owner_user_id != user_id:
            continue
        options = [item for item in items_by_objective.get(state.objective_id, [])
                   if set(item.required_lesson_ids) <= completed
                   and (include_practice_only or not item.practice_only)
                   and (code_enabled or item.kind != "code")]
        if not options:
            continue
        item = next((option for option in options if option.item_id not in recent_items), None)
        if item is None and require_fresh_variant:
            continue
        item = item or options[0]
        candidates.append(Candidate(
            state_id=state.id, objective_id=state.objective_id,
            item_id=item.item_id, item_version=item.version,
            due_at=_utc(state.due_at), status=state.status,
            consecutive_failures=state.consecutive_failures,
            missed_selection_count=state.missed_selection_count,
            kind=item.kind, estimated_seconds=item.estimated_seconds,
        ))
    return candidates


async def start_daily(db: AsyncSession, user_id: str, budget_seconds: int,
                      now: datetime | None = None) -> tuple[dict, bool]:
    now = now or datetime.now(UTC)
    active = await db.scalar(select(ReviewSession).where(
        ReviewSession.user_id == user_id, ReviewSession.mode == "daily",
        ReviewSession.status.in_(["active", "paused"]),
    ).order_by(ReviewSession.started_at.desc()))
    if active is not None and now - _utc(active.updated_at) < timedelta(days=7):
        return await snapshot(db, user_id, active.id), False
    if active is not None:
        active.status = "abandoned"
        active.finished_at = now
    await enrol_user(db, user_id, now)
    candidates = await _eligible_items(db, user_id, now)
    route = plan_daily(candidates, now, budget_seconds)
    if not route.steps:
        await db.commit()
        raise HTTPException(status_code=409, detail={"code": "no_review_items"})
    session = ReviewSession(user_id=user_id, mode="daily", budget_seconds=budget_seconds,
                            timezone="Europe/Moscow", status="active", version=1,
                            started_at=now, updated_at=now)
    db.add(session)
    await db.flush()
    states = {state.id: state for state in (await db.scalars(select(ReviewState).where(
        ReviewState.id.in_([candidate.state_id for candidate in route.steps])
    ))).all()}
    for ordinal, candidate in enumerate(route.steps):
        state = states[candidate.state_id]
        db.add(SessionStep(
            session_id=session.id, ordinal=ordinal, review_state_id=state.id,
            item_id=candidate.item_id, item_version=candidate.item_version,
            due_cycle=state.due_cycle, variant_id=candidate.item_id,
            expected_seconds=candidate.estimated_seconds, status="queued",
        ))
        state.missed_selection_count = 0
    if route.deferred_objective_ids:
        local_date = now.astimezone(ZoneInfo("Europe/Moscow")).date()
        local_start = datetime.combine(local_date, datetime.min.time(), ZoneInfo("Europe/Moscow"))
        day_start = local_start.astimezone(UTC)
        day_end = (local_start + timedelta(days=1)).astimezone(UTC)
        deferred_states = list((await db.scalars(select(ReviewState).where(
            ReviewState.user_id == user_id,
            ReviewState.objective_id.in_(route.deferred_objective_ids),
        ))).all())
        already_recorded_ids = set((await db.scalars(select(ReviewEvent.state_id).where(
            ReviewEvent.user_id == user_id,
            ReviewEvent.event_type == "selection_deferred",
            ReviewEvent.occurred_at >= day_start,
            ReviewEvent.occurred_at < day_end,
        ))).all())
        for state in deferred_states:
            if state.id not in already_recorded_ids:
                state.missed_selection_count = min(10, state.missed_selection_count + 1)
                db.add(ReviewEvent(user_id=user_id, state_id=state.id,
                                   event_type="selection_deferred",
                                   details={"local_date": local_date.isoformat()},
                                   occurred_at=now))
    await db.commit()
    return await snapshot(db, user_id, session.id), True


async def _selected_practice_candidates(
    db: AsyncSession, user_id: str, objective_ids: list[str], now: datetime,
) -> list[Candidate]:
    candidates = await _eligible_items(db, user_id, now, require_fresh_variant=True,
                                       include_practice_only=True)
    by_objective = {candidate.objective_id: candidate for candidate in candidates
                    if candidate.objective_id in objective_ids}
    authored = set((await db.execute(
        select(LearningObjective.id, ReviewState.id, ReviewItemVersion.item_id, ReviewItemVersion.version)
        .join(ReviewState, ReviewState.objective_id == LearningObjective.id)
        .join(ReviewItemVersion, ReviewItemVersion.objective_id == LearningObjective.id)
        .join(UserLessonProgress, (UserLessonProgress.lesson_id == LearningObjective.lesson_id)
              & (UserLessonProgress.user_id == user_id))
        .where(
            LearningObjective.id.in_(objective_ids), LearningObjective.owner_user_id.is_(None),
            ReviewState.user_id == user_id, ReviewState.active_content_revision == LearningObjective.content_revision,
            UserLessonProgress.is_completed.is_(True), ReviewItemVersion.owner_user_id.is_(None),
            ReviewItemVersion.source_type == "lesson", ReviewItemVersion.source_id == LearningObjective.lesson_id,
            is_current_published_item(),
        )
    )).all())
    chosen = []
    for objective_id in objective_ids:
        candidate = by_objective.get(objective_id)
        if candidate is None or (objective_id, candidate.state_id, candidate.item_id, candidate.item_version) not in authored:
            # Return the same generic conflict for any unavailable candidate.
            raise HTTPException(status_code=409, detail={"code": "selected_practice_unavailable"})
        chosen.append(candidate)
    return chosen


async def start_practice(db: AsyncSession, user_id: str,
                         payload: PracticeSessionCreate, now: datetime | None = None) -> tuple[dict, bool]:
    now = now or datetime.now(UTC)
    active = await db.scalar(select(ReviewSession).where(
        ReviewSession.user_id == user_id, ReviewSession.mode == "practice",
        ReviewSession.status.in_(["active", "paused"]),
    ).order_by(ReviewSession.started_at.desc()))
    if active is not None and now - _utc(active.updated_at) < timedelta(days=7):
        return await snapshot(db, user_id, active.id), False
    if payload.objective_ids is not None:
        # Validate all candidates before changing any state, including an
        # expired active session. No enrolment or partial launch.
        chosen = await _selected_practice_candidates(db, user_id, payload.objective_ids, now)
        if active is not None:
            active.status = "abandoned"
            active.finished_at = now
    else:
        if active is not None:
            active.status = "abandoned"
            active.finished_at = now
        await enrol_user(db, user_id, now)
        candidates = await _eligible_items(db, user_id, now, require_fresh_variant=True,
                                           include_practice_only=True)
        if payload.objective_id:
            candidates = [candidate for candidate in candidates if candidate.objective_id == payload.objective_id]
        if payload.module_id and payload.module_id != "all":
            lesson_ids = set((await db.scalars(select(Lesson.id).where(
                Lesson.node_id == payload.module_id
            ))).all())
            objective_ids = set((await db.scalars(select(LearningObjective.id).where(
                LearningObjective.lesson_id.in_(lesson_ids)
            ))).all())
            candidates = [candidate for candidate in candidates if candidate.objective_id in objective_ids]
        candidates.sort(key=lambda candidate: (-priority(candidate, now), candidate.objective_id, candidate.item_id))
        chosen = candidates[:payload.limit]
        if not chosen:
            raise HTTPException(status_code=409, detail={"code": "no_alternate_practice_items"})
    session = ReviewSession(user_id=user_id, mode="practice", budget_seconds=0,
                            timezone="Europe/Moscow", status="active", version=1,
                            started_at=now, updated_at=now)
    db.add(session)
    await db.flush()
    for ordinal, candidate in enumerate(chosen):
        db.add(SessionStep(session_id=session.id, ordinal=ordinal,
                           review_state_id=candidate.state_id,
                           item_id=candidate.item_id, item_version=candidate.item_version,
                           due_cycle=None, variant_id=candidate.item_id,
                           expected_seconds=candidate.estimated_seconds, status="queued"))
    await db.commit()
    return await snapshot(db, user_id, session.id), True


async def _owned_session(db: AsyncSession, user_id: str, session_id: str) -> ReviewSession:
    session = await db.scalar(select(ReviewSession).where(
        ReviewSession.id == session_id
    ).with_for_update())
    if session is None or session.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "session_not_found"})
    return session


async def _append_eligible_retries(db: AsyncSession, session: ReviewSession,
                                   completed_lessons: set[str]) -> None:
    if session.mode != "daily" or session.status != "active":
        return
    steps = list((await db.scalars(select(SessionStep).where(
        SessionStep.session_id == session.id
    ).order_by(SessionStep.ordinal))).all())
    retry_count = sum(step.retry_of_step_id is not None for step in steps)
    if retry_count >= 2:
        return
    expected = sum(step.expected_seconds for step in steps) + 120
    used_item_ids = {step.item_id for step in steps}
    for failed in steps:
        if failed.status != "feedback" or failed.review_state_id is None:
            continue
        if any(step.retry_of_step_id == failed.id for step in steps):
            continue
        evaluation = await db.scalar(select(RetentionEvaluation).join(
            RetentionAttempt, RetentionEvaluation.attempt_id == RetentionAttempt.id
        ).where(RetentionAttempt.step_id == failed.id).order_by(RetentionEvaluation.revision.desc()))
        if evaluation is None or evaluation.status != "incorrect":
            continue
        other_finished = [step.id for step in steps if step.ordinal > failed.ordinal
                          and step.review_state_id != failed.review_state_id
                          and step.status in ("feedback", "finished", "skipped")]
        if not can_retry(failed.id, other_finished, retry_count):
            continue
        item = await db.scalar(select(ReviewItemVersion).where(
            ReviewItemVersion.item_id == failed.item_id,
            ReviewItemVersion.version == failed.item_version,
        ))
        alternatives = list((await db.scalars(select(ReviewItemVersion).where(
            ReviewItemVersion.objective_id == item.objective_id,
            ReviewItemVersion.item_id != failed.item_id,
            is_current_published_item(),
        ).order_by(ReviewItemVersion.item_id, ReviewItemVersion.version.desc()))).all())
        alternative = next((candidate for candidate in alternatives
                            if candidate.item_id not in used_item_ids
                            and candidate.kind != "code"
                            and set(candidate.required_lesson_ids) <= completed_lessons
                            and expected + candidate.estimated_seconds <= session.budget_seconds), None)
        if alternative is None:
            continue
        retry = SessionStep(
            session_id=session.id, ordinal=max(step.ordinal for step in steps) + 1,
            review_state_id=failed.review_state_id,
            item_id=alternative.item_id, item_version=alternative.version,
            due_cycle=failed.due_cycle, variant_id=alternative.item_id,
            expected_seconds=alternative.estimated_seconds,
            retry_of_step_id=failed.id, status="queued",
        )
        db.add(retry)
        steps.append(retry)
        used_item_ids.add(alternative.item_id)
        expected += alternative.estimated_seconds
        retry_count += 1
        if retry_count >= 2:
            break


async def snapshot(db: AsyncSession, user_id: str, session_id: str) -> dict:
    session = await _owned_session(db, user_id, session_id)
    steps = list((await db.scalars(select(SessionStep).where(
        SessionStep.session_id == session_id
    ).order_by(SessionStep.ordinal))).all())
    initial = [step for step in steps if step.retry_of_step_id is None]
    next_step = next((step for step in steps if step.status in ("queued", "answering")), None)
    public_step = None
    if next_step is not None:
        item = await db.scalar(select(ReviewItemVersion).where(
            ReviewItemVersion.item_id == next_step.item_id,
            ReviewItemVersion.version == next_step.item_version,
        ))
        state = await db.get(ReviewState, next_step.review_state_id) if next_step.review_state_id else None
        objective = await db.get(LearningObjective, item.objective_id) if item else None
        if item is not None:
            public_step = {
                "id": next_step.id, "item_id": item.item_id, "version": item.version,
                "kind": item.kind, "prompt_markdown": item.prompt_markdown,
                "options": [{"option_id": option["option_id"], "text": option["text"]}
                            for option in item.response_spec.get("options") or []],
                "estimated_seconds": item.estimated_seconds,
                "starter_code": item.response_spec.get("starter_code") if item.kind == "code" else None,
                "selection_reason": state.reason if state and state.reason else "Час повторити",
                "source_label": objective.title if objective else "Вивчена тема",
                "draft": next_step.draft_payload,
            }
    pending = await db.scalar(select(func.count(RetentionAttempt.id)).where(
        RetentionAttempt.session_id == session_id,
        RetentionAttempt.evaluation_status == "pending",
    )) or 0
    result = {
        "id": session.id, "mode": session.mode, "status": session.status,
        "version": session.version, "budget_seconds": session.budget_seconds,
        "initial_count": len(initial),
        "unique_answered_count": sum(step.status in ("feedback", "finished") for step in initial),
        "retry_count": len(steps) - len(initial),
        "predicted_seconds": sum(step.expected_seconds for step in initial) + 120,
        "next_step": public_step, "pending_attempts": pending,
    }
    if session.status == "completed":
        attempts = list((await db.scalars(select(RetentionAttempt).where(
            RetentionAttempt.session_id == session_id,
        ).order_by(RetentionAttempt.submitted_at, RetentionAttempt.id))).all())
        result["attempt_history"] = [{
            "attempt_id": attempt.id,
            "evaluation_status": attempt.evaluation_status,
            "item_id": attempt.item_id,
        } for attempt in attempts if attempt.attempt_kind != "skip"]
        latest_evaluations: dict[str, RetentionEvaluation] = {}
        if attempts:
            evaluation_rows = await db.scalars(select(RetentionEvaluation).where(
                RetentionEvaluation.attempt_id.in_([attempt.id for attempt in attempts]),
            ).order_by(RetentionEvaluation.attempt_id, RetentionEvaluation.revision.desc()))
            for evaluation in evaluation_rows:
                latest_evaluations.setdefault(evaluation.attempt_id, evaluation)
        attempts_by_step = {attempt.step_id: attempt for attempt in attempts}
        unique_initial = list(dict.fromkeys(
            (step.review_state_id, step.due_cycle) if step.review_state_id and step.due_cycle
            else (step.id, None) for step in initial
        )) if session.mode == "daily" else []
        summary = {
            "unique_total": len(unique_initial) if session.mode == "daily" else len(initial),
            "retry_count": len(steps) - len(initial),
            "finalized": 0, "pending": 0, "xp_awarded": 0,
            "independent": 0, "assisted": 0, "self_checked": 0,
            "failed": 0, "deferred": 0, "scheduled": [],
        }
        if session.mode == "practice":
            for step in initial:
                attempt = attempts_by_step.get(step.id)
                if attempt is None or attempt.attempt_kind == "skip":
                    summary["deferred"] += 1
                    continue
                evaluation = latest_evaluations.get(attempt.id)
                if evaluation is None or evaluation.status in ("pending", "unavailable", "disputed"):
                    summary["pending"] += 1
                elif evaluation.method == "self_check":
                    summary["self_checked"] += 1
                elif (evaluation.status == "correct" and
                      evaluation.method in ("deterministic", "ai_rubric", "sandbox") and
                      not attempt.hinted and not attempt.revealed_before_answer):
                    summary["independent"] += 1
                elif evaluation.status in ("correct", "partial"):
                    summary["assisted"] += 1
                elif evaluation.status == "incorrect":
                    summary["failed"] += 1
                else:
                    summary["pending"] += 1
            summary["finalized"] = (summary["independent"] + summary["assisted"] +
                                    summary["self_checked"] + summary["failed"])
            summary["follow_up_objectives"] = await practice_follow_up_objectives(db, user_id, session_id)
            result["summary"] = summary
            return result
        finalizations = list((await db.scalars(select(CycleFinalization).join(
            RetentionAttempt, CycleFinalization.first_attempt_id == RetentionAttempt.id,
        ).where(RetentionAttempt.session_id == session_id))).all())
        finalizations_by_cycle = {(item.state_id, item.due_cycle): item for item in finalizations}
        rewards_by_finalization: dict[str, int] = {}
        titles_by_state: dict[str, str] = {}
        if finalizations:
            finalization_ids = [item.id for item in finalizations]
            rewards_by_finalization = dict((await db.execute(select(
                RewardClaim.finalization_id, RewardClaim.amount,
            ).where(RewardClaim.finalization_id.in_(finalization_ids)))).all())
            titles_by_state = dict((await db.execute(select(
                ReviewState.id, LearningObjective.title,
            ).join(LearningObjective, ReviewState.objective_id == LearningObjective.id).where(
                ReviewState.id.in_([item.state_id for item in finalizations]),
            ))).all())
        step_by_id = {step.id: step for step in steps}
        attempts_by_cycle: dict[tuple[str, str], list[RetentionAttempt]] = {}
        for attempt in attempts:
            step = step_by_id.get(attempt.step_id)
            if step is not None and step.review_state_id and step.due_cycle and attempt.attempt_kind != "skip":
                attempts_by_cycle.setdefault((step.review_state_id, step.due_cycle), []).append(attempt)
        first_step_by_cycle = {
            (step.review_state_id, step.due_cycle) if step.review_state_id and step.due_cycle
            else (step.id, None): step for step in initial
        }
        for step in first_step_by_cycle.values():
            if not step.review_state_id or not step.due_cycle:
                summary["deferred"] += 1
                continue
            cycle = (step.review_state_id, step.due_cycle)
            finalization = finalizations_by_cycle.get(cycle)
            cycle_attempts = attempts_by_cycle.get(cycle, [])
            if finalization is None:
                summary["pending" if cycle_attempts else "deferred"] += 1
                continue
            evaluations = [latest_evaluations.get(attempt.id) for attempt in cycle_attempts]
            if any(evaluation is None or evaluation.status in ("pending", "unavailable", "disputed")
                   for evaluation in evaluations):
                evidence = "pending"
            elif evaluations and any(evaluation.revision > 1 for evaluation in evaluations):
                final_evaluation = evaluations[-1]
                had_lapse = any(evaluation.status == "incorrect" for evaluation in evaluations)
                had_assistance = (len(cycle_attempts) > 1 or
                                  any(attempt.hinted or attempt.revealed_before_answer
                                      for attempt in cycle_attempts))
                if final_evaluation.status == "incorrect":
                    evidence = "failed"
                elif final_evaluation.status == "partial" or had_lapse or had_assistance:
                    evidence = "assisted"
                else:
                    evidence = ("verified" if final_evaluation.method in ("deterministic", "ai_rubric", "sandbox")
                                else "self")
            else:
                evidence = finalization.evidence_kind
            bucket = {"verified": "independent", "assisted": "assisted",
                      "partial": "assisted", "self": "self_checked",
                      "failed": "failed"}.get(evidence, "pending")
            summary[bucket] += 1
            if bucket != "pending":
                summary["xp_awarded"] += rewards_by_finalization.get(finalization.id, 0)
                schedule = finalization.new_schedule_snapshot
                due_at = datetime.fromisoformat(schedule["due_at"])
                summary["scheduled"].append({
                    "title": titles_by_state.get(step.review_state_id, "Вивчена тема"),
                    "due_at": (due_at.replace(tzinfo=UTC) if due_at.tzinfo is None else due_at).isoformat(),
                    "status": schedule["status"],
                })
        summary["finalized"] = (summary["independent"] + summary["assisted"] +
                                summary["self_checked"] + summary["failed"])
        result["summary"] = summary
    return result


async def change_session(db: AsyncSession, user_id: str, session_id: str,
                         action: str, expected_version: int) -> dict:
    session = await _owned_session(db, user_id, session_id)
    if session.version != expected_version:
        raise HTTPException(status_code=409, detail={"code": "version_conflict", "session_version": session.version})
    allowed = {"pause": ("active", "paused"), "resume": ("paused", "active"),
               "finish": ("active", "completed")}
    from_status, to_status = allowed[action]
    if session.status != from_status:
        raise HTTPException(status_code=409, detail={"code": "invalid_session_transition"})
    if action == "finish" and session.mode == "daily":
        from app.services.review_progress import finalize_session

        await finalize_session(db, session)
    session.status = to_status
    session.version += 1
    session.updated_at = datetime.now(UTC)
    if action == "finish":
        session.finished_at = session.updated_at
    await db.commit()
    result = await snapshot(db, user_id, session_id)
    return result


async def save_draft(db: AsyncSession, user_id: str, session_id: str,
                     step_id: str, payload: DraftUpdate) -> dict:
    session = await _owned_session(db, user_id, session_id)
    if session.version != payload.expected_version:
        raise HTTPException(status_code=409, detail={"code": "version_conflict", "session_version": session.version})
    step = await db.get(SessionStep, step_id)
    if step is None or step.session_id != session.id:
        raise HTTPException(status_code=404, detail={"code": "step_not_found"})
    if session.status != "active" or step.status not in ("queued", "answering"):
        raise HTTPException(status_code=409, detail={"code": "step_not_editable"})
    item = await db.scalar(select(ReviewItemVersion).where(
        ReviewItemVersion.item_id == step.item_id, ReviewItemVersion.version == step.item_version
    ))
    if item is None or payload.answer_payload.kind != item.kind:
        raise HTTPException(status_code=422, detail={"code": "answer_kind_mismatch"})
    step.draft_payload = payload.answer_payload.model_dump(mode="json")
    step.draft_duration_seconds = payload.active_duration_seconds
    step.status = "answering"
    session.version += 1
    session.updated_at = datetime.now(UTC)
    await db.commit()
    return await snapshot(db, user_id, session_id)


async def submit_attempt(db: AsyncSession, user_id: str, session_id: str,
                         step_id: str, key: str, payload: AttemptCreate) -> dict:
    # Reject missing/incorrect consent before storing an answer or contacting a provider.
    if payload.ai_connection is not None and not payload.ai_consent:
        raise HTTPException(status_code=422, detail={"code": "ai_consent_required"})
    if payload.ai_consent and (payload.ai_connection is None or payload.attempt_kind != "answer"
                               or payload.answer_payload is None or payload.answer_payload.kind != "short_answer"):
        raise HTTPException(status_code=422, detail={"code": "ai_consent_scope_invalid"})
    try:
        UUID(key)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail={"code": "invalid_idempotency_key"}) from exc
    business = payload.model_dump(mode="json", exclude={"ai_connection", "ai_consent"}, exclude_none=True)
    request_hash = hashlib.sha256(json.dumps(business, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    existing = await db.scalar(select(RetentionAttempt).where(
        RetentionAttempt.user_id == user_id, RetentionAttempt.idempotency_key == key
    ))
    if existing is not None:
        if existing.request_hash != request_hash or existing.step_id != step_id:
            raise HTTPException(status_code=409, detail={"code": "idempotency_conflict"})
        return {"attempt_id": existing.id, "evaluation_status": existing.evaluation_status,
                "snapshot": await snapshot(db, user_id, existing.session_id)}
    session = await _owned_session(db, user_id, session_id)
    if session.version != payload.expected_version:
        raise HTTPException(status_code=409, detail={"code": "version_conflict", "session_version": session.version})
    step = await db.get(SessionStep, step_id)
    if step is None or step.session_id != session_id:
        raise HTTPException(status_code=404, detail={"code": "step_not_found"})
    if session.status != "active" or step.status not in ("queued", "answering"):
        raise HTTPException(status_code=409, detail={"code": "step_not_answerable"})
    current = await db.scalar(select(SessionStep.id).where(
        SessionStep.session_id == session_id,
        SessionStep.status.in_(["queued", "answering"]),
    ).order_by(SessionStep.ordinal).limit(1))
    if current != step_id:
        raise HTTPException(status_code=409, detail={"code": "step_out_of_order"})
    item = await db.scalar(select(ReviewItemVersion).where(
        ReviewItemVersion.item_id == step.item_id, ReviewItemVersion.version == step.item_version,
        ReviewItemVersion.publication_status == "published",
    ))
    if item is None:
        raise HTTPException(status_code=409, detail={"code": "item_unpublished"})
    completed = set((await db.scalars(select(UserLessonProgress.lesson_id).where(
        UserLessonProgress.user_id == user_id, UserLessonProgress.is_completed.is_(True)
    ))).all())
    if not set(item.required_lesson_ids) <= completed:
        raise HTTPException(status_code=409, detail={"code": "prerequisite_not_completed"})
    if payload.answer_payload is not None and payload.answer_payload.kind != item.kind:
        raise HTTPException(status_code=422, detail={"code": "answer_kind_mismatch"})
    result = None
    if payload.attempt_kind == "answer":
        result = evaluate_answer(item.kind, payload.answer_payload, item.response_spec)
        if result.status == "invalid":
            raise HTTPException(status_code=422, detail={"code": "invalid_answer"})
    elif payload.attempt_kind == "dont_remember":
        result = EvaluationResult("incorrect", "Поки не згадав — повернемося до іншого прикладу.")
    answer = payload.answer_payload.model_dump(mode="json") if payload.answer_payload else None
    answer_hash = hashlib.sha256(json.dumps(answer, sort_keys=True, ensure_ascii=False).encode()).hexdigest() if answer else None
    attempt = RetentionAttempt(
        user_id=user_id, session_id=session_id, step_id=step_id,
        item_id=item.item_id, item_version=item.version,
        attempt_kind=payload.attempt_kind, answer_payload=answer,
        answer_hash=answer_hash, active_duration_seconds=payload.active_duration_seconds,
        effort=payload.effort,
        idempotency_key=key, request_hash=request_hash, evaluation_status="pending",
    )
    db.add(attempt)
    step.status = "pending_evaluation" if payload.attempt_kind == "answer" else "skipped" if payload.attempt_kind == "skip" else "feedback"
    session.version += 1
    session.updated_at = datetime.now(UTC)
    try:
        await db.commit()  # immutable answer is durable before any future external grader call
    except SQLAlchemyError as exc:
        await db.rollback()
        collision = await db.scalar(select(RetentionAttempt).where(
            RetentionAttempt.step_id == step_id
        ))
        if collision is not None:
            if collision.user_id == user_id and collision.idempotency_key == key and collision.request_hash == request_hash:
                return {"attempt_id": collision.id, "evaluation_status": collision.evaluation_status,
                        "snapshot": await snapshot(db, user_id, collision.session_id)}
            raise HTTPException(status_code=409, detail={"code": "step_already_answered"}) from exc
        raise HTTPException(status_code=503, detail={"code": "attempt_not_saved", "retryable": True}) from exc
    criteria_results: list[dict] = []
    model_id = None
    if (item.kind == "short_answer" and payload.ai_consent and payload.ai_connection is not None and answer is not None
            and get_settings().retention_ai_grading_enabled):
        from app.services.recall_grader import GradingUnavailable, grade_short_answer

        try:
            graded = await grade_short_answer(
                item.prompt_markdown, item.rubric, item.reference_answer,
                answer["text"], payload.ai_connection, get_settings(),
            )
            result = EvaluationResult(graded.status, graded.feedback, "ai_rubric")
            criteria_results = graded.criteria_results
            model_id = graded.model_id
        except GradingUnavailable:
            result = EvaluationResult("unavailable", "AI-перевірка недоступна; ваша відповідь збережена.", "unavailable")
    if item.kind == "code" and answer is not None:
        from app.services.practice_checker import check_practice

        checked = await check_practice(
            answer["code"], item.response_spec.get("function_name") or "",
            item.response_spec.get("private_tests") or [], item.runtime_version or "",
            attempt.id, get_settings(),
        )
        result = EvaluationResult(checked.status, checked.feedback,
                                  "sandbox" if checked.status != "unavailable" else "unavailable")
    if item.source_type == "note":
        # The owner may edit or delete the note while an AI request is in flight.
        # Lock the item through evaluation commit. A concurrent deletion then
        # either precedes this read or follows it and redacts the new evaluation.
        await db.refresh(item, with_for_update=True)
        if item.publication_status != "published":
            result = EvaluationResult("unavailable", "Джерело питання змінено або видалено.", "unavailable")
            criteria_results = []
            model_id = None
    if result is not None:
        evaluation = RetentionEvaluation(
            attempt_id=attempt.id, revision=1, method=result.method,
            status=result.status, feedback=result.feedback,
            rubric_version=item.version, criteria_results=criteria_results,
            model_id=model_id,
        )
        db.add(evaluation)
        attempt.evaluation_status = result.status
        step.status = "feedback" if result.status != "unavailable" else "pending_evaluation"
        if result.status == "incorrect":
            await _append_eligible_retries(db, session, completed)
        await db.commit()
    else:
        attempt.evaluation_status = "skipped"
        await db.commit()
    return {"attempt_id": attempt.id, "evaluation_status": attempt.evaluation_status,
            "snapshot": await snapshot(db, user_id, session_id)}


async def run_code_for_step(db: AsyncSession, user_id: str, session_id: str,
                            step_id: str, payload: PracticeRunInput) -> dict:
    session = await _owned_session(db, user_id, session_id)
    step = await db.get(SessionStep, step_id)
    if step is None or step.session_id != session.id:
        raise HTTPException(status_code=404, detail={"code": "step_not_found"})
    if session.status != "active" or step.status not in ("queued", "answering"):
        raise HTTPException(status_code=409, detail={"code": "step_not_runnable"})
    current = await db.scalar(select(SessionStep.id).where(
        SessionStep.session_id == session_id,
        SessionStep.status.in_(["queued", "answering"]),
    ).order_by(SessionStep.ordinal).limit(1))
    if current != step_id:
        raise HTTPException(status_code=409, detail={"code": "step_out_of_order"})
    item = await db.scalar(select(ReviewItemVersion).where(
        ReviewItemVersion.item_id == step.item_id,
        ReviewItemVersion.version == step.item_version,
        ReviewItemVersion.publication_status == "published",
    ))
    if item is None or item.kind != "code":
        raise HTTPException(status_code=409, detail={"code": "not_a_code_item"})
    from app.core.config import get_settings
    from app.services.practice_checker import run_practice

    return await run_practice(payload.code, payload.stdin, get_settings())


async def recheck_code_attempt(db: AsyncSession, user_id: str, attempt_id: str) -> dict:
    attempt = await db.get(RetentionAttempt, attempt_id)
    if attempt is None or attempt.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "attempt_not_found"})
    if not attempt.answer_payload or attempt.answer_payload.get("kind") != "code":
        raise HTTPException(status_code=409, detail={"code": "not_a_code_attempt"})
    if attempt.evaluation_status != "unavailable":
        return {"attempt_id": attempt.id, "evaluation_status": attempt.evaluation_status,
                "snapshot": await snapshot(db, user_id, attempt.session_id)}
    item = await db.scalar(select(ReviewItemVersion).where(
        ReviewItemVersion.item_id == attempt.item_id,
        ReviewItemVersion.version == attempt.item_version,
    ))
    if item is None:
        raise HTTPException(status_code=409, detail={"code": "item_missing"})
    from app.core.config import get_settings
    from app.services.practice_checker import check_practice

    checked = await check_practice(
        attempt.answer_payload["code"], item.response_spec.get("function_name") or "",
        item.response_spec.get("private_tests") or [], item.runtime_version or "",
        attempt.id, get_settings(),
    )
    if checked.status == "unavailable":
        return {"attempt_id": attempt.id, "evaluation_status": "unavailable",
                "snapshot": await snapshot(db, user_id, attempt.session_id)}
    revision = (await db.scalar(select(func.max(RetentionEvaluation.revision)).where(
        RetentionEvaluation.attempt_id == attempt.id
    )) or 0) + 1
    db.add(RetentionEvaluation(
        attempt_id=attempt.id, revision=revision, method="sandbox",
        status=checked.status, feedback=checked.feedback,
        rubric_version=item.version, criteria_results=[],
    ))
    attempt.evaluation_status = checked.status
    step = await db.get(SessionStep, attempt.step_id)
    step.status = "feedback"
    session = await _owned_session(db, user_id, attempt.session_id)
    if session.status == "completed":
        from app.services.review_progress import finalize_session

        await finalize_session(db, session)
    await db.commit()
    return {"attempt_id": attempt.id, "evaluation_status": checked.status,
            "snapshot": await snapshot(db, user_id, attempt.session_id)}


async def feedback(db: AsyncSession, user_id: str, attempt_id: str) -> dict:
    attempt = await db.get(RetentionAttempt, attempt_id)
    if attempt is None or attempt.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "attempt_not_found"})
    if attempt.attempt_kind == "skip" or attempt.evaluation_status == "pending":
        raise HTTPException(status_code=409, detail={"code": "feedback_not_ready"})
    item = await db.scalar(select(ReviewItemVersion).where(
        ReviewItemVersion.item_id == attempt.item_id,
        ReviewItemVersion.version == attempt.item_version,
    ))
    evaluation = await db.scalar(select(RetentionEvaluation).where(
        RetentionEvaluation.attempt_id == attempt_id
    ).order_by(RetentionEvaluation.revision.desc()))
    session = await db.get(ReviewSession, attempt.session_id)
    step = await db.get(SessionStep, attempt.step_id)
    from app.services.review_progress import preview_cycle

    schedule_preview, xp_pending = await preview_cycle(db, attempt, session, step)
    effort_editable = (session.mode == "daily" and session.status == "active" and step.status == "feedback" and
                       attempt.attempt_kind == "answer" and evaluation is not None and
                       evaluation.status in ("correct", "partial", "incorrect"))
    selected_option_text = None
    if item and attempt.answer_payload and attempt.answer_payload.get("kind") == "choice":
        selected_option_text = next((option["text"] for option in
                                     item.response_spec.get("options", [])
                                     if option.get("option_id") == attempt.answer_payload.get("option_id")), None)
    return {
        "attempt_id": attempt.id, "answer_payload": attempt.answer_payload,
        "selected_option_text": selected_option_text,
        "evaluation_status": attempt.evaluation_status,
        "evaluation_method": evaluation.method if evaluation else None,
        "can_dispute": evaluation is not None and evaluation.method == "ai_rubric"
        and evaluation.status in ("correct", "partial", "incorrect"),
        "item_kind": item.kind if item else None,
        "feedback": evaluation.feedback if evaluation else None,
        "rubric": item.rubric if item else [],
        "reference_answer": item.reference_answer if item else None,
        "explanation": item.explanation if item else None,
        "source_id": item.source_id if item else None,
        "source_type": item.source_type if item else None,
        "effort": attempt.effort, "effort_editable": effort_editable,
        "schedule_preview": schedule_preview, "xp_pending": xp_pending,
    }


async def set_attempt_effort(db: AsyncSession, user_id: str, attempt_id: str,
                             payload: EffortInput) -> dict:
    attempt = await db.get(RetentionAttempt, attempt_id)
    if attempt is None or attempt.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "attempt_not_found"})
    session = await _owned_session(db, user_id, attempt.session_id)
    if session.version != payload.expected_version:
        raise HTTPException(status_code=409, detail={"code": "version_conflict", "session_version": session.version})
    step = await db.get(SessionStep, attempt.step_id)
    if (session.mode != "daily" or session.status != "active" or step is None or step.status != "feedback" or
            attempt.attempt_kind != "answer" or attempt.evaluation_status not in
            ("correct", "partial", "incorrect")):
        raise HTTPException(status_code=409, detail={"code": "effort_locked"})
    if attempt.effort != payload.effort:
        attempt.effort = payload.effort
        session.version += 1
        session.updated_at = datetime.now(UTC)
        await db.commit()
    return {"attempt_id": attempt.id, "effort": attempt.effort,
            "snapshot": await snapshot(db, user_id, session.id)}


async def dispute_attempt(db: AsyncSession, user_id: str, attempt_id: str,
                          payload: DisputeInput) -> dict:
    attempt = await db.get(RetentionAttempt, attempt_id)
    if attempt is None or attempt.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "attempt_not_found"})
    session = await _owned_session(db, user_id, attempt.session_id)
    if session.version != payload.expected_version:
        raise HTTPException(status_code=409, detail={"code": "version_conflict", "session_version": session.version})
    latest = await db.scalar(select(RetentionEvaluation).where(
        RetentionEvaluation.attempt_id == attempt.id
    ).order_by(RetentionEvaluation.revision.desc()))
    if (latest is None or latest.method != "ai_rubric"
            or latest.status not in ("correct", "partial", "incorrect")
            or not attempt.answer_payload or attempt.answer_payload.get("kind") != "short_answer"):
        raise HTTPException(status_code=409, detail={"code": "dispute_not_available"})
    step = await db.get(SessionStep, attempt.step_id)
    now = datetime.now(UTC)
    from app.services.review_progress import revoke_cycle_for_dispute

    await revoke_cycle_for_dispute(db, attempt, step, now)
    db.add(RetentionEvaluation(
        attempt_id=attempt.id, revision=latest.revision + 1, method="learner_dispute",
        status="disputed", feedback="Оцінку оскаржено. Перевірте відповідь повторно.",
        rubric_version=latest.rubric_version,
        criteria_results=[{"reason": payload.reason}],
    ))
    attempt.evaluation_status = "disputed"
    step.status = "pending_evaluation"
    session.version += 1
    session.updated_at = now
    await db.commit()
    return {"attempt_id": attempt.id, "evaluation_status": "disputed",
            "snapshot": await snapshot(db, user_id, session.id)}


async def reevaluate_attempt(db: AsyncSession, user_id: str, attempt_id: str,
                             payload: ReevaluateInput) -> dict:
    if not payload.ai_consent:
        raise HTTPException(status_code=422, detail={"code": "ai_consent_required"})
    attempt = await db.get(RetentionAttempt, attempt_id)
    if attempt is None or attempt.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "attempt_not_found"})
    session = await _owned_session(db, user_id, attempt.session_id)
    if session.version != payload.expected_version:
        raise HTTPException(status_code=409, detail={"code": "version_conflict", "session_version": session.version})
    if (attempt.evaluation_status not in ("disputed", "unavailable")
            or not attempt.answer_payload or attempt.answer_payload.get("kind") != "short_answer"):
        raise HTTPException(status_code=409, detail={"code": "reevaluation_not_available"})
    previous_status = attempt.evaluation_status
    item = await db.scalar(select(ReviewItemVersion).where(
        ReviewItemVersion.item_id == attempt.item_id,
        ReviewItemVersion.version == attempt.item_version,
    ))
    if item is None:
        raise HTTPException(status_code=409, detail={"code": "item_missing"})
    from app.core.config import get_settings
    from app.services.recall_grader import GradingUnavailable, grade_short_answer

    if not get_settings().retention_ai_grading_enabled:
        return {"attempt_id": attempt.id, "evaluation_status": previous_status,
                "snapshot": await snapshot(db, user_id, session.id), "retryable": False}

    try:
        graded = await grade_short_answer(
            item.prompt_markdown, item.rubric, item.reference_answer,
            attempt.answer_payload["text"], payload.ai_connection, get_settings(),
        )
    except GradingUnavailable:
        return {"attempt_id": attempt.id, "evaluation_status": previous_status,
                "snapshot": await snapshot(db, user_id, session.id), "retryable": True}
    latest_revision = (await db.scalar(select(func.max(RetentionEvaluation.revision)).where(
        RetentionEvaluation.attempt_id == attempt.id
    )) or 0) + 1
    db.add(RetentionEvaluation(
        attempt_id=attempt.id, revision=latest_revision, method="ai_rubric",
        status=graded.status, feedback=graded.feedback,
        rubric_version=item.version, criteria_results=graded.criteria_results,
        model_id=graded.model_id,
    ))
    attempt.evaluation_status = graded.status
    step = await db.get(SessionStep, attempt.step_id)
    step.status = "feedback"
    session.version += 1
    session.updated_at = datetime.now(UTC)
    from app.services.review_progress import apply_dispute_correction, finalize_session

    await db.flush()
    if session.status == "completed":
        corrected = await apply_dispute_correction(db, attempt, step, graded.status, session.updated_at)
        if not corrected:
            await finalize_session(db, session, session.updated_at)
    await db.commit()
    return {"attempt_id": attempt.id, "evaluation_status": graded.status,
            "snapshot": await snapshot(db, user_id, session.id)}


async def self_check_attempt(db: AsyncSession, user_id: str, attempt_id: str,
                             payload: SelfCheckInput) -> dict:
    attempt = await db.get(RetentionAttempt, attempt_id)
    if attempt is None or attempt.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "attempt_not_found"})
    session = await _owned_session(db, user_id, attempt.session_id)
    if session.version != payload.expected_version:
        raise HTTPException(status_code=409, detail={"code": "version_conflict", "session_version": session.version})
    if (attempt.evaluation_status != "unavailable" or attempt.attempt_kind != "answer"
            or not attempt.answer_payload or attempt.answer_payload.get("kind") != "short_answer"):
        raise HTTPException(status_code=409, detail={"code": "self_check_not_available"})
    item = await db.scalar(select(ReviewItemVersion).where(
        ReviewItemVersion.item_id == attempt.item_id,
        ReviewItemVersion.version == attempt.item_version,
    ))
    expected_ids = {criterion["criterion_id"] for criterion in item.rubric}
    decisions = [decision.model_dump() for decision in payload.decisions]
    given_ids = [decision["criterion_id"] for decision in decisions]
    if len(given_ids) != len(set(given_ids)) or set(given_ids) != expected_ids:
        raise HTTPException(status_code=422, detail={"code": "criterion_ids_mismatch"})
    states = [decision["status"] for decision in decisions]
    status = "correct" if all(state == "met" for state in states) else (
        "incorrect" if all(state == "missed" for state in states) else "partial"
    )
    revision = (await db.scalar(select(func.max(RetentionEvaluation.revision)).where(
        RetentionEvaluation.attempt_id == attempt.id
    )) or 0) + 1
    db.add(RetentionEvaluation(
        attempt_id=attempt.id, revision=revision, method="self_check",
        status=status, criteria_results=decisions,
        feedback="Самоперевірка збережена; вона не підтверджує опанування і не дає XP.",
        rubric_version=item.version,
    ))
    attempt.evaluation_status = status
    step = await db.get(SessionStep, attempt.step_id)
    step.status = "feedback"
    session.version += 1
    session.updated_at = datetime.now(UTC)
    await db.commit()
    return {"attempt_id": attempt.id, "evaluation_status": status,
            "snapshot": await snapshot(db, user_id, session.id)}
