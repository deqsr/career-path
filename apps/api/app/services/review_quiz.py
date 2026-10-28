"""Assigned, stable choice quizzes over published questions from learned lessons."""

import random
from datetime import UTC, datetime
from uuid import NAMESPACE_URL, uuid5

from fastapi import HTTPException
from sqlalchemy import select, tuple_, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas.assessment import RetentionQuizSubmit
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    Lesson,
    QuizRun,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    SessionStep,
    UserLessonProgress,
)


async def start_quiz(db: AsyncSession, user_id: str, module_id: str) -> dict:
    lessons = set((await db.scalars(select(Lesson.id).where(Lesson.node_id == module_id))).all())
    if not lessons:
        raise HTTPException(status_code=404, detail={"code": "module_not_found"})
    completed = set((await db.scalars(select(UserLessonProgress.lesson_id).where(
        UserLessonProgress.user_id == user_id, UserLessonProgress.is_completed.is_(True),
    ))).all())
    eligible = lessons & completed
    if not eligible:
        raise HTTPException(status_code=409, detail={"code": "no_learned_quiz_content"})
    items = list((await db.scalars(select(ReviewItemVersion).join(
        LearningObjective, ReviewItemVersion.objective_id == LearningObjective.id,
    ).join(
        CatalogLessonPublication, CatalogLessonPublication.lesson_id == LearningObjective.lesson_id,
    ).where(
        LearningObjective.lesson_id.in_(eligible),
        LearningObjective.owner_user_id.is_(None),
        CatalogLessonPublication.editorial_status == "published",
        ReviewItemVersion.kind == "choice",
        ReviewItemVersion.owner_user_id.is_(None),
        ReviewItemVersion.publication_status == "published",
    ).order_by(ReviewItemVersion.item_id, ReviewItemVersion.version.desc()))).all())
    rng = random.SystemRandom()
    latest_by_item = {}
    for item in items:
        latest_by_item.setdefault(item.item_id, item)
    candidates = list(latest_by_item.values())
    rng.shuffle(candidates)
    chosen: list[ReviewItemVersion] = []
    used_objectives: set[str] = set()
    for item in candidates:
        if item.objective_id in used_objectives or not set(item.required_lesson_ids) <= completed:
            continue
        chosen.append(item)
        used_objectives.add(item.objective_id)
        if len(chosen) == 10:
            break
    if not chosen:
        raise HTTPException(status_code=409, detail={"code": "no_published_quiz_items"})
    now = datetime.now(UTC)
    session = ReviewSession(user_id=user_id, mode="quiz", budget_seconds=0,
                            timezone="Europe/Moscow", status="active", version=1,
                            started_at=now, updated_at=now)
    db.add(session)
    await db.flush()
    assignments = []
    for ordinal, item in enumerate(chosen):
        option_ids = [option["option_id"] for option in item.response_spec.get("options") or []]
        if not 3 <= len(option_ids) <= 5:
            continue
        rng.shuffle(option_ids)
        step = SessionStep(session_id=session.id, ordinal=ordinal, item_id=item.item_id,
                           item_version=item.version, expected_seconds=item.estimated_seconds,
                           status="queued")
        db.add(step)
        await db.flush()
        assignments.append({"item_id": item.item_id, "version": item.version,
                            "step_id": step.id, "option_order": option_ids})
    if not assignments:
        await db.rollback()
        raise HTTPException(status_code=409, detail={"code": "no_valid_quiz_items"})
    run = QuizRun(session_id=session.id, user_id=user_id, mode="learning",
                  assignments=assignments, assigned_count=len(assignments), version=1)
    db.add(run)
    await db.commit()
    return await quiz_snapshot(db, user_id, run.id)


async def quiz_snapshot(db: AsyncSession, user_id: str, run_id: str) -> dict:
    run = await db.get(QuizRun, run_id)
    if run is None or run.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "quiz_not_found"})
    item_keys = [(assignment["item_id"], assignment["version"]) for assignment in run.assignments]
    items = { (item.item_id, item.version): item for item in (await db.scalars(
        select(ReviewItemVersion).where(
            tuple_(ReviewItemVersion.item_id, ReviewItemVersion.version).in_(item_keys)
        )
    )).all()}
    questions = []
    feedback = []
    for assignment in run.assignments:
        item = items.get((assignment["item_id"], assignment["version"]))
        if item is None:
            raise HTTPException(status_code=409, detail={"code": "quiz_item_missing"})
        options = {option["option_id"]: option for option in item.response_spec["options"]}
        questions.append({"item_id": item.item_id, "prompt_markdown": item.prompt_markdown,
                          "options": [{"option_id": option_id, "text": options[option_id]["text"]}
                                      for option_id in assignment["option_order"]]})
        if run.submitted_at is not None:
            selected = assignment.get("selected_option_id")
            correct = selected == item.response_spec["correct_option_id"]
            feedback.append({"item_id": item.item_id, "selected_option_id": selected,
                             "correct": correct,
                             "explanation": item.explanation if correct else
                             (options.get(selected, {}).get("misconception") if selected else "Відповідь пропущено.")})
    result = {"id": run.id, "mode": run.mode, "assigned_count": run.assigned_count,
              "status": "completed" if run.submitted_at else "active", "questions": questions}
    if run.submitted_at:
        result.update({"correct_count": run.correct_count,
                       "score": run.correct_count / run.assigned_count,
                       "feedback": feedback})
    return result


async def submit_quiz(db: AsyncSession, user_id: str, run_id: str,
                      payload: RetentionQuizSubmit) -> dict:
    answers = payload.answers
    now = datetime.now(UTC)
    # Claim the run before reading it. Two tabs then serialize on the same row,
    # including on SQLite where SELECT FOR UPDATE has no locking effect.
    claimed = await db.scalar(update(QuizRun).where(
        QuizRun.id == run_id, QuizRun.user_id == user_id, QuizRun.submitted_at.is_(None),
    ).values(submitted_at=now, version=QuizRun.version + 1).returning(QuizRun.id))
    run = await db.get(QuizRun, run_id)
    if run is None or run.user_id != user_id:
        raise HTTPException(status_code=404, detail={"code": "quiz_not_found"})
    ids = [answer.item_id for answer in answers]
    if len(ids) != len(set(ids)):
        raise HTTPException(status_code=422, detail={"code": "duplicate_quiz_item"})
    submitted = {answer.item_id: answer.option_id for answer in answers}
    assigned = {assignment["item_id"]: assignment for assignment in run.assignments}
    if not set(ids) <= set(assigned):
        raise HTTPException(status_code=422, detail={"code": "unassigned_quiz_item"})
    if claimed is None:
        previous = {assignment["item_id"]: assignment.get("selected_option_id")
                    for assignment in run.assignments if assignment.get("selected_option_id") is not None}
        if run.submitted_at is None or submitted != previous:
            raise HTTPException(status_code=409, detail={"code": "quiz_already_submitted"})
        return await quiz_snapshot(db, user_id, run_id)
    updated = []
    correct_count = 0
    item_keys = [(assignment["item_id"], assignment["version"]) for assignment in run.assignments]
    items = { (item.item_id, item.version): item for item in (await db.scalars(
        select(ReviewItemVersion).where(
            tuple_(ReviewItemVersion.item_id, ReviewItemVersion.version).in_(item_keys)
        )
    )).all()}
    steps = {step.id: step for step in (await db.scalars(select(SessionStep).where(
        SessionStep.id.in_([assignment["step_id"] for assignment in run.assignments])
    ))).all()}
    attempts = []
    for assignment in run.assignments:
        item = items.get((assignment["item_id"], assignment["version"]))
        if item is None:
            raise HTTPException(status_code=409, detail={"code": "quiz_item_missing"})
        option_id = submitted.get(item.item_id)
        if option_id is not None and option_id not in assignment["option_order"]:
            raise HTTPException(status_code=422, detail={"code": "unknown_option_id", "item_id": item.item_id})
        correct = option_id == item.response_spec["correct_option_id"]
        correct_count += correct
        updated.append({**assignment, "selected_option_id": option_id})
        attempt = RetentionAttempt(
            user_id=user_id, session_id=run.session_id, step_id=assignment["step_id"],
            item_id=item.item_id, item_version=item.version,
            attempt_kind="answer" if option_id else "skip",
            answer_payload={"kind": "choice", "option_id": option_id} if option_id else None,
            active_duration_seconds=0,
            idempotency_key=str(uuid5(NAMESPACE_URL, f"quiz:{run.id}:{item.item_id}")),
            request_hash=str(uuid5(NAMESPACE_URL, f"answer:{run.id}:{item.item_id}:{option_id}")),
            evaluation_status="correct" if correct else "incorrect",
            submitted_at=now,
        )
        attempts.append((attempt, item, correct))
        step = steps.get(assignment["step_id"])
        if step is None:
            raise HTTPException(status_code=409, detail={"code": "quiz_step_missing"})
        step.status = "finished"
    db.add_all(attempt for attempt, _, _ in attempts)
    await db.flush()
    db.add_all(RetentionEvaluation(
        attempt_id=attempt.id, revision=1, method="deterministic",
        status="correct" if correct else "incorrect",
        feedback=item.explanation if correct else "Відповідь потребує повторення.",
        rubric_version=item.version, criteria_results=[],
    ) for attempt, item, correct in attempts)
    run.assignments = updated
    run.correct_count = correct_count
    session = await db.get(ReviewSession, run.session_id)
    session.status = "completed"
    session.finished_at = now
    session.updated_at = now
    await db.commit()
    return await quiz_snapshot(db, user_id, run.id)
