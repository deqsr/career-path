"""One schedule transition and at most one reward per objective/due cycle."""

from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import select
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
    for (state_id, due_cycle), cycle_steps in groups.items():
        if await db.scalar(select(CycleFinalization.id).where(
            CycleFinalization.state_id == state_id,
            CycleFinalization.due_cycle == due_cycle,
        )):
            continue
        state = await db.get(ReviewState, state_id)
        if state is None:
            continue
        step_ids = [step.id for step in cycle_steps]
        attempts = list((await db.scalars(select(RetentionAttempt).where(
            RetentionAttempt.step_id.in_(step_ids)
        ).order_by(RetentionAttempt.submitted_at, RetentionAttempt.id))).all())
        if not attempts or all(attempt.attempt_kind == "skip" for attempt in attempts):
            summary["deferred"] += 1
            continue
        evaluations: dict[str, RetentionEvaluation] = {}
        for attempt in attempts:
            evaluation = await db.scalar(select(RetentionEvaluation).where(
                RetentionEvaluation.attempt_id == attempt.id
            ).order_by(RetentionEvaluation.revision.desc()))
            if evaluation:
                evaluations[attempt.id] = evaluation
        valid = [(attempt, evaluations[attempt.id]) for attempt in attempts
                 if attempt.id in evaluations and evaluations[attempt.id].status in
                 ("correct", "partial", "incorrect")]
        if not valid or any(attempt.evaluation_status in ("pending", "unavailable", "disputed")
                            for attempt in attempts if attempt.id not in evaluations):
            summary["pending"] += 1
            continue
        first_attempt = valid[0][0]
        final_attempt, final_evaluation = valid[-1]
        had_lapse = any(evaluation.status == "incorrect" for _, evaluation in valid)
        had_assistance = any(attempt.hinted or attempt.revealed_before_answer
                             for attempt, _ in valid)
        if final_evaluation.status == "incorrect":
            rating = 1
            evidence_kind = "failed"
        elif final_evaluation.status == "partial" or had_lapse or had_assistance:
            rating = 2
            evidence_kind = "assisted" if had_assistance else "partial"
        else:
            rating = {"hard": 2, "good": 3, "easy": 4}.get(final_attempt.effort, 3)
            evidence_kind = "verified" if final_evaluation.method in ("deterministic", "ai_rubric", "sandbox") else "self"
        # A self-check may update timing but never creates a verified claim.
        if evidence_kind == "self" and rating == 3:
            rating = 3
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
            user_id=session.user_id, state_id=state.id, due_cycle=due_cycle,
            first_attempt_id=first_attempt.id, final_evaluation_id=final_evaluation.id,
            previous_schedule_snapshot=previous, new_schedule_snapshot=new,
            policy_version=1,
            elapsed_seconds=sum(attempt.active_duration_seconds for attempt in attempts),
            evidence_kind=evidence_kind, occurred_at=now,
        )
        db.add(finalization)
        await db.flush()
        db.add(ReviewEvent(user_id=session.user_id, state_id=state.id,
                           attempt_id=final_attempt.id, event_type="cycle_finalized",
                           details={"rating": rating, "evidence_kind": evidence_kind},
                           occurred_at=now))
        objective = await db.get(LearningObjective, state.objective_id)
        learner = await db.get(User, session.user_id)
        reward = 10 if (final_evaluation.status == "correct" and evidence_kind == "verified"
                        and first_attempt.id == final_attempt.id and learner and objective) else 0
        transaction_id = None
        if reward:
            learner.xp = (learner.xp or 0) + reward
            learner.level = calculate_level(learner.xp)
            transaction = XPTransaction(
                user_id=session.user_id, amount=reward,
                reason="Самостійне підтверджене повторення",
                source_type="retention", source_id=objective.id,
                created_at=now,
            )
            db.add(transaction)
            await db.flush()
            transaction_id = transaction.id
        db.add(RewardClaim(
            user_id=session.user_id, objective_id=state.objective_id,
            due_cycle=due_cycle, finalization_id=finalization.id,
            amount=reward, xp_transaction_id=transaction_id,
            status="awarded" if reward else "no_reward",
        ))
        summary["finalized"] += 1
        summary["xp_awarded"] += reward
        summary["independent" if evidence_kind == "verified" else "failed" if rating == 1 else "assisted"] += 1
    return summary
