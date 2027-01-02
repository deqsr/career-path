"""One schedule transition and at most one reward per objective/due cycle."""

from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    CycleFinalization,
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewEvent,
    ReviewSession,
    ReviewState,
    RewardClaim,
    SessionStep,
    User,
    XPTransaction,
)
from app.services.spaced_repetition import calculate_schedule
from app.services.xp import calculate_level


def _schedule_snapshot(state: ReviewState) -> dict:
    return {
        "due_at": state.due_at.isoformat(), "due_cycle": state.due_cycle,
        "ease_factor": state.ease_factor, "interval_days": state.interval_days,
        "repetitions": state.repetitions, "lapses": state.lapses,
        "consecutive_failures": state.consecutive_failures, "status": state.status,
    }


def _cycle_rating(evaluated: list[tuple[RetentionAttempt, RetentionEvaluation]]) -> tuple[int, str]:
    """Use the same correctness, assistance, and retry ceiling for preview and finalization."""
    final_attempt, final_evaluation = evaluated[-1]
    had_lapse = any(evaluation.status == "incorrect" for _, evaluation in evaluated)
    had_assistance = (len(evaluated) > 1 or
                      any(attempt.hinted or attempt.revealed_before_answer
                          for attempt, _ in evaluated))
    if final_evaluation.status == "incorrect":
        return 1, "failed"
    if final_evaluation.status == "partial" or had_lapse or had_assistance:
        return 2, "assisted" if had_assistance else "partial"
    rating = {"hard": 2, "good": 3, "easy": 4}.get(final_attempt.effort, 3)
    evidence = "verified" if final_evaluation.method in ("deterministic", "ai_rubric", "sandbox") else "self"
    return rating, evidence


async def preview_cycle(db: AsyncSession, attempt: RetentionAttempt,
                        session: ReviewSession, step: SessionStep,
                        now: datetime | None = None) -> tuple[dict | None, int]:
    """Read-only estimate until finish; after finish return the persisted schedule."""
    if session.mode != "daily" or attempt.attempt_kind == "skip" or not step.review_state_id or not step.due_cycle:
        return None, 0
    state = await db.get(ReviewState, step.review_state_id)
    if state is None:
        return None, 0
    cycle_steps = list((await db.scalars(select(SessionStep).where(
        SessionStep.session_id == session.id,
        SessionStep.review_state_id == step.review_state_id,
        SessionStep.due_cycle == step.due_cycle,
    ))).all())
    attempts = list((await db.scalars(select(RetentionAttempt).where(
        RetentionAttempt.step_id.in_([cycle_step.id for cycle_step in cycle_steps]),
        RetentionAttempt.attempt_kind != "skip",
    ).order_by(RetentionAttempt.submitted_at, RetentionAttempt.id))).all())
    if not attempts:
        return None, 0
    evaluations: dict[str, RetentionEvaluation] = {}
    rows = await db.scalars(select(RetentionEvaluation).where(
        RetentionEvaluation.attempt_id.in_([item.id for item in attempts]),
    ).order_by(RetentionEvaluation.attempt_id, RetentionEvaluation.revision.desc()))
    for evaluation in rows:
        evaluations.setdefault(evaluation.attempt_id, evaluation)
    if any(item.id not in evaluations or item.evaluation_status in ("pending", "unavailable", "disputed") or
           evaluations[item.id].status not in ("correct", "partial", "incorrect") for item in attempts):
        return None, 0
    evaluated = [(item, evaluations[item.id]) for item in attempts]
    rating, evidence = _cycle_rating(evaluated)
    if session.status == "completed":
        finalization = await db.scalar(select(CycleFinalization).where(
            CycleFinalization.state_id == step.review_state_id,
            CycleFinalization.due_cycle == step.due_cycle,
        ))
        if finalization is None:
            return None, 0
        saved = finalization.new_schedule_snapshot
        due_at = datetime.fromisoformat(saved["due_at"])
        return {
            "next_due_at": (due_at.replace(tzinfo=UTC) if due_at.tzinfo is None else due_at).isoformat(),
            "interval_days": saved["interval_days"], "rating": rating, "provisional": False,
        }, 0
    if session.status != "active":
        return None, 0
    now = now or datetime.now(UTC)
    calculated = calculate_schedule(
        rating=rating, ease_factor=state.ease_factor,
        interval_days=state.interval_days, repetitions=state.repetitions,
        lapses=state.lapses, now=now,
    )
    learner = await db.get(User, attempt.user_id) if evidence == "verified" and len(evaluated) == 1 else None
    return {
        "next_due_at": calculated.due_at.isoformat(),
        "interval_days": calculated.interval_days, "rating": rating, "provisional": True,
    }, 10 if learner is not None else 0


async def revoke_cycle_for_dispute(db: AsyncSession, attempt: RetentionAttempt,
                                   step: SessionStep, now: datetime) -> None:
    if not step.review_state_id or not step.due_cycle:
        return
    finalization = await db.scalar(select(CycleFinalization).where(
        CycleFinalization.state_id == step.review_state_id,
        CycleFinalization.due_cycle == step.due_cycle,
    ))
    if finalization is None:
        return
    claim = await db.scalar(select(RewardClaim).where(
        RewardClaim.finalization_id == finalization.id
    ))
    if claim is not None:
        if claim.amount > 0:
            learner = await db.get(User, attempt.user_id)
            if learner is not None:
                learner.xp = max(0, learner.xp - claim.amount)
                learner.level = calculate_level(learner.xp)
                db.add(XPTransaction(
                    user_id=attempt.user_id, amount=-claim.amount,
                    reason="Корекція оскарженої перевірки",
                    source_type="retention_correction", source_id=finalization.id,
                    created_at=now,
                ))
        claim.amount = 0
        claim.status = "disputed"
    state = await db.get(ReviewState, step.review_state_id)
    previous = finalization.previous_schedule_snapshot
    if state is not None and state.due_cycle == finalization.new_schedule_snapshot.get("due_cycle"):
        state.due_at = datetime.fromisoformat(previous["due_at"])
        state.due_cycle = previous["due_cycle"]
        state.ease_factor = previous["ease_factor"]
        state.interval_days = previous["interval_days"]
        state.repetitions = previous["repetitions"]
        state.lapses = previous["lapses"]
        state.consecutive_failures = previous["consecutive_failures"]
        state.status = "suspended"
    db.add(ReviewEvent(user_id=attempt.user_id, state_id=step.review_state_id,
                       attempt_id=attempt.id, event_type="grading_disputed",
                       details={"finalization_id": finalization.id,
                                "prior_status": finalization.evidence_kind}, occurred_at=now))


async def apply_dispute_correction(db: AsyncSession, attempt: RetentionAttempt,
                                   step: SessionStep, verdict: str, now: datetime) -> bool:
    """Apply a corrected verdict to the latest cycle if it has no newer evidence."""
    if not step.review_state_id or not step.due_cycle:
        return False
    finalization = await db.scalar(select(CycleFinalization).where(
        CycleFinalization.state_id == step.review_state_id,
        CycleFinalization.due_cycle == step.due_cycle,
    ))
    if finalization is None:
        return False
    state = await db.get(ReviewState, step.review_state_id)
    previous = finalization.previous_schedule_snapshot
    cycle_steps = list((await db.scalars(select(SessionStep).where(
        SessionStep.review_state_id == step.review_state_id,
        SessionStep.due_cycle == step.due_cycle,
    ))).all())
    cycle_attempts = list((await db.scalars(select(RetentionAttempt).where(
        RetentionAttempt.step_id.in_([cycle_step.id for cycle_step in cycle_steps]),
        RetentionAttempt.attempt_kind != "skip",
    ).order_by(RetentionAttempt.submitted_at, RetentionAttempt.id))).all())
    evaluated: list[tuple[RetentionAttempt, RetentionEvaluation]] = []
    for cycle_attempt in cycle_attempts:
        latest = await db.scalar(select(RetentionEvaluation).where(
            RetentionEvaluation.attempt_id == cycle_attempt.id,
        ).order_by(RetentionEvaluation.revision.desc()))
        if latest is None or latest.status not in ("correct", "partial", "incorrect"):
            return True  # another disputed or unavailable attempt keeps the cycle suspended
        evaluated.append((cycle_attempt, latest))
    if not evaluated:
        return True
    first_attempt = evaluated[0][0]
    final_attempt, final_evaluation = evaluated[-1]
    had_lapse = any(evaluation.status == "incorrect" for _, evaluation in evaluated)
    had_assistance = (len(evaluated) > 1 or
                      any(item.hinted or item.revealed_before_answer for item, _ in evaluated))
    independent_cycle = (first_attempt.id == final_attempt.id and not had_assistance
                         and final_evaluation.status == "correct"
                         and final_evaluation.method in ("deterministic", "ai_rubric", "sandbox"))
    if final_evaluation.status == "incorrect":
        rating = 1
    elif final_evaluation.status == "partial" or had_lapse or had_assistance:
        rating = 2
    else:
        rating = {"hard": 2, "good": 3, "easy": 4}.get(final_attempt.effort, 3)
    schedule_recomputed = state is not None and state.status == "suspended" and state.due_cycle == previous["due_cycle"]
    if schedule_recomputed:
        calculated = calculate_schedule(
            rating=rating, ease_factor=previous["ease_factor"],
            interval_days=previous["interval_days"], repetitions=previous["repetitions"],
            lapses=previous["lapses"], now=now,
        )
        state.ease_factor = calculated.ease_factor
        state.interval_days = calculated.interval_days
        state.repetitions = calculated.repetitions
        state.lapses = calculated.lapses
        state.due_at = calculated.due_at
        state.due_cycle = str(uuid4())
        state.status = "relearning" if rating == 1 else "scheduled"
        state.consecutive_failures = previous["consecutive_failures"] + 1 if rating == 1 else 0
        state.last_reviewed_at = now
        finalization.new_schedule_snapshot = _schedule_snapshot(state)
    claim = await db.scalar(select(RewardClaim).where(
        RewardClaim.finalization_id == finalization.id
    ))
    if claim is not None:
        reward = 10 if schedule_recomputed and independent_cycle else 0
        if reward and claim.amount == 0:
            learner = await db.get(User, attempt.user_id)
            if learner is not None:
                learner.xp = (learner.xp or 0) + reward
                learner.level = calculate_level(learner.xp)
                transaction = XPTransaction(
                    user_id=attempt.user_id, amount=reward,
                    reason="Корекція перевіреного повторення",
                    source_type="retention_correction", source_id=finalization.id,
                    created_at=now,
                )
                db.add(transaction)
                await db.flush()
                claim.xp_transaction_id = transaction.id
                claim.amount = reward
        claim.status = "corrected_awarded" if claim.amount else "corrected_no_reward"
    db.add(ReviewEvent(user_id=attempt.user_id, state_id=step.review_state_id,
                       attempt_id=attempt.id, event_type="grading_corrected",
                       details={"finalization_id": finalization.id, "verdict": verdict,
                                "cycle_rating": rating,
                                "schedule_recomputed": schedule_recomputed},
                       occurred_at=now))
    return True


async def finalize_session(db: AsyncSession, session: ReviewSession,
                           now: datetime | None = None) -> dict:
    """Finalize evaluated cycles in the caller's transaction; leave pending untouched."""
    now = now or datetime.now(UTC)
    steps = list((await db.scalars(select(SessionStep).where(
        SessionStep.session_id == session.id,
        SessionStep.review_state_id.is_not(None),
    ).order_by(SessionStep.ordinal))).all())
    groups: dict[tuple[str, str], list[SessionStep]] = {}
    for step in steps:
        if step.due_cycle:
            groups.setdefault((step.review_state_id, step.due_cycle), []).append(step)
    summary = {"finalized": 0, "pending": 0, "xp_awarded": 0,
               "independent": 0, "assisted": 0, "failed": 0, "deferred": 0}
    if not groups:
        return summary
    existing = set((await db.execute(select(
        CycleFinalization.state_id, CycleFinalization.due_cycle,
    ).where(tuple_(CycleFinalization.state_id, CycleFinalization.due_cycle).in_(groups)))).all())
    states = {state.id: state for state in (await db.scalars(select(ReviewState).where(
        ReviewState.id.in_([state_id for state_id, _ in groups]),
    ))).all()}
    attempts_by_step: dict[str, RetentionAttempt] = {
        attempt.step_id: attempt for attempt in (await db.scalars(select(RetentionAttempt).where(
            RetentionAttempt.session_id == session.id,
        ).order_by(RetentionAttempt.submitted_at, RetentionAttempt.id))).all()
    }
    attempt_ids = [attempt.id for attempt in attempts_by_step.values()]
    evaluations: dict[str, RetentionEvaluation] = {}
    if attempt_ids:
        evaluation_rows = await db.scalars(select(RetentionEvaluation).where(
            RetentionEvaluation.attempt_id.in_(attempt_ids),
        ).order_by(RetentionEvaluation.attempt_id, RetentionEvaluation.revision.desc()))
        for evaluation in evaluation_rows:
            evaluations.setdefault(evaluation.attempt_id, evaluation)
    objective_ids = set((await db.scalars(select(LearningObjective.id).where(
        LearningObjective.id.in_([state.objective_id for state in states.values()]),
    ))).all())
    learner = await db.get(User, session.user_id)
    claims: list[RewardClaim] = []
    for (state_id, due_cycle), cycle_steps in groups.items():
        if (state_id, due_cycle) in existing:
            continue
        state = states.get(state_id)
        if state is None:
            continue
        # A material catalog revision can rotate the due cycle while an older
        # session is open. Its answer remains history, but cannot schedule or
        # reward the new content revision.
        if state.due_cycle != due_cycle:
            summary["deferred"] += 1
            continue
        attempts = [attempts_by_step[step.id] for step in cycle_steps
                    if step.id in attempts_by_step]
        attempts.sort(key=lambda attempt: (attempt.submitted_at, attempt.id))
        if not attempts or all(attempt.attempt_kind == "skip" for attempt in attempts):
            summary["deferred"] += 1
            continue
        valid = [(attempt, evaluations[attempt.id]) for attempt in attempts
                 if attempt.id in evaluations and evaluations[attempt.id].status in
                 ("correct", "partial", "incorrect")]
        if not valid or any(
            attempt.attempt_kind != "skip" and (
                attempt.evaluation_status in ("pending", "unavailable", "disputed") or
                attempt.id not in evaluations or
                evaluations[attempt.id].status in ("pending", "unavailable", "disputed")
            ) for attempt in attempts
        ):
            summary["pending"] += 1
            continue
        first_attempt = valid[0][0]
        final_attempt, final_evaluation = valid[-1]
        rating, evidence_kind = _cycle_rating(valid)
        previous = _schedule_snapshot(state)
        calculated = calculate_schedule(
            rating=rating, ease_factor=state.ease_factor,
            interval_days=state.interval_days, repetitions=state.repetitions,
            lapses=state.lapses, now=now,
        )
        state.ease_factor = calculated.ease_factor
        state.interval_days = calculated.interval_days
        state.repetitions = calculated.repetitions
        state.lapses = calculated.lapses
        state.due_at = calculated.due_at
        state.status = "relearning" if rating == 1 else "scheduled"
        state.consecutive_failures = state.consecutive_failures + 1 if rating == 1 else 0
        state.last_reviewed_at = now
        state.due_cycle = str(uuid4())
        new = _schedule_snapshot(state)
        finalization = CycleFinalization(
            id=str(uuid4()),
            user_id=session.user_id, state_id=state.id, due_cycle=due_cycle,
            first_attempt_id=first_attempt.id, final_evaluation_id=final_evaluation.id,
            previous_schedule_snapshot=previous, new_schedule_snapshot=new,
            policy_version=1,
            elapsed_seconds=sum(attempt.active_duration_seconds for attempt in attempts),
            evidence_kind=evidence_kind, occurred_at=now,
        )
        db.add(finalization)
        db.add(ReviewEvent(user_id=session.user_id, state_id=state.id,
                           attempt_id=final_attempt.id, event_type="cycle_finalized",
                           details={"rating": rating, "evidence_kind": evidence_kind},
                           occurred_at=now))
        reward = 10 if (final_evaluation.status == "correct" and evidence_kind == "verified"
                        and first_attempt.id == final_attempt.id and learner
                        and state.objective_id in objective_ids) else 0
        transaction_id = None
        if reward:
            learner.xp = (learner.xp or 0) + reward
            learner.level = calculate_level(learner.xp)
            transaction = XPTransaction(
                id=str(uuid4()),
                user_id=session.user_id, amount=reward,
                reason="Самостійне підтверджене повторення",
                source_type="retention", source_id=state.objective_id,
                created_at=now,
            )
            db.add(transaction)
            transaction_id = transaction.id
        claims.append(RewardClaim(
            user_id=session.user_id, objective_id=state.objective_id,
            due_cycle=due_cycle, finalization_id=finalization.id,
            amount=reward, xp_transaction_id=transaction_id,
            status="awarded" if reward else "no_reward",
        ))
        summary["finalized"] += 1
        summary["xp_awarded"] += reward
        summary["independent" if evidence_kind == "verified" else "failed" if rating == 1 else "assisted"] += 1
    if claims:
        # The claims carry scalar FK IDs, not ORM relationships. Flush both
        # parent tables before adding claims so immediate PostgreSQL FK checks
        # cannot see an uninserted XP transaction or finalization. Both flushes
        # remain in the caller's transaction; there is no intermediate commit.
        await db.flush()
        db.add_all(claims)
    await db.flush()
    return summary
