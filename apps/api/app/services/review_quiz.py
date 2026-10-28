"""Assigned, stable choice quizzes over published questions from learned lessons."""

import random
from datetime import UTC, datetime
from uuid import NAMESPACE_URL, uuid4, uuid5

from fastapi import HTTPException
from sqlalchemy import select, tuple_, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas.assessment import RetentionQuizCreate, RetentionQuizSubmit
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    Lesson,
    QuizAttempt,
    QuizRun,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    SessionStep,
    UserLessonProgress,
)


async def start_quiz(db: AsyncSession, user_id: str, module_id: str) -> dict:
    return await create_quiz(db, user_id, RetentionQuizCreate(
        mode="learning", module_id=module_id, limit=10))


async def create_quiz(db: AsyncSession, user_id: str,
                      payload: RetentionQuizCreate) -> dict:
    lesson_query = select(Lesson.id)
    if payload.module_id is not None:
        lesson_query = lesson_query.where(Lesson.node_id == payload.module_id)
    lessons = set((await db.scalars(lesson_query)).all())
    if not lessons and payload.module_id is not None:
        raise HTTPException(status_code=404, detail={"code": "module_not_found"})
    completed = set((await db.scalars(select(UserLessonProgress.lesson_id).where(
        UserLessonProgress.user_id == user_id, UserLessonProgress.is_completed.is_(True),
    ))).all())
    eligible = lessons & completed if payload.mode == "learning" else lessons
    if not eligible and payload.mode == "learning":
        raise HTTPException(status_code=409, detail={"code": "no_learned_quiz_content"})
    rows = list((await db.execute(select(ReviewItemVersion, Lesson.node_id,
                                         Lesson.id, Lesson.title).join(
        LearningObjective, ReviewItemVersion.objective_id == LearningObjective.id,
    ).join(
        Lesson, Lesson.id == LearningObjective.lesson_id,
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
    latest_by_item: dict[str, tuple[ReviewItemVersion, str, str, str]] = {}
    for item, item_module_id, lesson_id, lesson_title in rows:
        latest_by_item.setdefault(item.item_id, (item, item_module_id, lesson_id, lesson_title))
    candidates = list(latest_by_item.values())
    rng.shuffle(candidates)
    chosen: list[tuple[ReviewItemVersion, str, str, str]] = []
    used_objectives: set[str] = set()
    for item, item_module_id, lesson_id, lesson_title in candidates:
        if item.objective_id in used_objectives or (
            payload.mode == "learning" and not set(item.required_lesson_ids) <= completed
        ):
            continue
        chosen.append((item, item_module_id, lesson_id, lesson_title))
        used_objectives.add(item.objective_id)
        if len(chosen) == payload.limit:
            break
    if not chosen:
        raise HTTPException(status_code=409, detail={"code": "no_published_quiz_items"})
    now = datetime.now(UTC)
    session = ReviewSession(id=str(uuid4()), user_id=user_id,
                            mode="quiz" if payload.mode == "learning" else "diagnostic",
                            budget_seconds=0,
                            timezone="Europe/Moscow", status="active", version=1,
                            started_at=now, updated_at=now)
    db.add(session)
    assignments = []
    steps = []
    for item, item_module_id, lesson_id, lesson_title in chosen:
        option_ids = [option["option_id"] for option in item.response_spec.get("options") or []]
        if not 3 <= len(option_ids) <= 5:
            continue
        rng.shuffle(option_ids)
        step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=len(assignments), item_id=item.item_id,
                           item_version=item.version, expected_seconds=item.estimated_seconds,
                           status="queued")
        steps.append(step)
        assignments.append({"item_id": item.item_id, "version": item.version,
                            "step_id": step.id, "option_order": option_ids,
                            "module_id": item_module_id, "lesson_id": lesson_id,
                            "lesson_title": lesson_title, "learned": lesson_id in completed,
                            "prerequisites_learned": set(item.required_lesson_ids) <= completed})
    if not assignments:
        await db.rollback()
        raise HTTPException(status_code=409, detail={"code": "no_valid_quiz_items"})
    run = QuizRun(session_id=session.id, user_id=user_id, mode=payload.mode,
                  assignments=assignments, assigned_count=len(assignments), version=1)
    db.add_all([*steps, run])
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
                          "lesson_id": assignment.get("lesson_id"),
                          "lesson_title": assignment.get("lesson_title"),
                          "learned": assignment.get("learned"),
                          "prerequisites_learned": assignment.get("prerequisites_learned"),
                          "options": [{"option_id": option_id, "text": options[option_id]["text"]}
                                      for option_id in assignment["option_order"]]})
        if run.submitted_at is not None:
            selected = assignment.get("selected_option_id")
            correct = selected == item.response_spec["correct_option_id"]
            feedback.append({"item_id": item.item_id, "selected_option_id": selected,
                             "correct": correct,
                             "correct_option_id": item.response_spec["correct_option_id"],
                             "correct_option_text": options[item.response_spec["correct_option_id"]]["text"],
                             "explanation": item.explanation if correct else
                             ((options.get(selected, {}).get("misconception") or item.explanation)
                              if selected else "Відповідь пропущено.")})
    status = "completed" if run.submitted_at else "active"
    result = {"id": run.id, "quiz_run_id": run.id, "mode": run.mode,
              "version": run.version, "assigned_count": run.assigned_count,
              "status": status, "questions": questions,
              "session_snapshot": {"id": run.session_id, "mode": run.mode, "status": status}}
    if run.submitted_at:
        result.update({"correct_count": run.correct_count,
                       "score": run.correct_count / run.assigned_count,
                       "feedback": feedback, "feedback_per_item": feedback})
    return result


async def submit_quiz(db: AsyncSession, user_id: str, run_id: str,
                      payload: RetentionQuizSubmit) -> dict:
    answers = payload.answers
    now = datetime.now(UTC)
    # Claim the run before reading it. Two tabs then serialize on the same row,
    # including on SQLite where SELECT FOR UPDATE has no locking effect.
    claim = update(QuizRun).where(
        QuizRun.id == run_id, QuizRun.user_id == user_id, QuizRun.submitted_at.is_(None),
    )
    if payload.expected_version is not None:
        claim = claim.where(QuizRun.version == payload.expected_version)
    claimed = await db.scalar(claim.values(
        submitted_at=now, version=QuizRun.version + 1).returning(QuizRun.id))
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
        if run.submitted_at is None:
            raise HTTPException(status_code=409, detail={
                "code": "version_conflict", "quiz_version": run.version})
        previous = {assignment["item_id"]: assignment.get("selected_option_id")
                    for assignment in run.assignments if assignment.get("selected_option_id") is not None}
        if submitted != previous:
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
            id=str(uuid4()),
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
    db.add_all(RetentionEvaluation(
        attempt_id=attempt.id, revision=1, method="deterministic",
        status="correct" if correct else "incorrect",
        feedback=item.explanation if correct else "Відповідь потребує повторення.",
        rubric_version=item.version, criteria_results=[],
    ) for attempt, item, correct in attempts)
    run.assignments = updated
    run.correct_count = correct_count
    if run.mode == "learning":
        by_module: dict[str, list[dict]] = {}
        for assignment in updated:
            module_id = assignment.get("module_id")
            if module_id:
                by_module.setdefault(module_id, []).append(assignment)
        for module_id, module_assignments in by_module.items():
            module_correct = sum(
                assignment.get("selected_option_id") == items[
                    (assignment["item_id"], assignment["version"])
                ].response_spec["correct_option_id"]
                for assignment in module_assignments
            )
            db.add(QuizAttempt(
                user_id=user_id, node_id=module_id,
                score=module_correct / len(module_assignments),
                answers={assignment["item_id"]: assignment["option_order"].index(option_id)
                         for assignment in module_assignments
                         if (option_id := assignment.get("selected_option_id")) is not None},
            ))
    session = await db.get(ReviewSession, run.session_id)
    session.status = "completed"
    session.finished_at = now
    session.updated_at = now
    await db.commit()
    return await quiz_snapshot(db, user_id, run.id)
