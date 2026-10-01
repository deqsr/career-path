from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    InterviewQuestion,
    LearningTask,
    Lesson,
    QuizAttempt,
    ReviewCard,
    RoadmapNode,
    UserActivity,
    UserLessonProgress,
    UserTaskProgress,
)


async def calculate_readiness(user_id: str, session: AsyncSession) -> dict:
    """
    Computes real candidate readiness score:
    - 40% Practice: percentage of roadmap tasks completed
    - 30% Quizzes: average score across module quizzes
    - 20% Retention (SM-2): retention rate of spaced repetition cards
    - 10% Interview Prep: interview questions practiced/reviewed
    """
    # 1. Practice progress
    total_tasks = await session.scalar(select(func.count(LearningTask.id))) or 1
    completed_tasks = (
        await session.scalar(
            select(func.count(UserTaskProgress.id)).where(
                UserTaskProgress.user_id == user_id,
                UserTaskProgress.status == "completed",
            )
        )
        or 0
    )
    practice_percent = min(100, round((completed_tasks / total_tasks) * 100))

    # 2. Quiz performance + Theory (lesson completion) — combined as "Квізи & Теорія"
    attempts = list(
        (
            await session.scalars(select(QuizAttempt.score).where(QuizAttempt.user_id == user_id))
        ).all()
    )
    raw_quiz_percent = 0
    if attempts:
        raw_quiz_percent = min(100, round(sum(attempts) / len(attempts)))

    # Theory: percentage of lessons completed
    total_lessons = await session.scalar(select(func.count(Lesson.id))) or 1
    completed_lessons = (
        await session.scalar(
            select(func.count(UserLessonProgress.id)).where(
                UserLessonProgress.user_id == user_id,
                UserLessonProgress.is_completed == True,  # noqa: E712
            )
        )
        or 0
    )
    theory_percent = min(100, round((completed_lessons / total_lessons) * 100))

    # Blend: if user has quiz attempts, 50/50 quiz + theory; otherwise theory only
    if attempts:
        quiz_percent = min(100, round((raw_quiz_percent + theory_percent) / 2))
    else:
        quiz_percent = theory_percent

    # 3. SM-2 Spaced repetition retention
    # User must actually conduct spaced review sessions to earn retention score.
    # Cards newly created on task completion are merely scheduled (repetitions=1, 0 reviews completed).
    actual_reviews_count = (
        await session.scalar(
            select(func.count(UserActivity.id)).where(
                UserActivity.user_id == user_id,
                UserActivity.activity_type == "review_session",
            )
        )
        or 0
    )
    total_cards = (
        await session.scalar(select(func.count(ReviewCard.id)).where(ReviewCard.user_id == user_id))
        or 0
    )
    if actual_reviews_count > 0 and total_cards > 0:
        retained_cards = (
            await session.scalar(
                select(func.count(ReviewCard.id)).where(
                    ReviewCard.user_id == user_id,
                    ReviewCard.ease_factor >= 2.0,
                    ReviewCard.repetitions >= 2,
                )
            )
            or 0
        )
        review_retention_percent = min(100, round((retained_cards / total_cards) * 100))
    else:
        review_retention_percent = 0

    # 4. Interview preparation activities
    interview_count = (
        await session.scalar(
            select(func.count(UserActivity.id)).where(
                UserActivity.user_id == user_id,
                UserActivity.activity_type.in_(["interview_prep", "interview_practice"]),
            )
        )
        or 0
    )
    total_interview_questions = await session.scalar(select(func.count(InterviewQuestion.id))) or 30
    interview_percent = min(100, round((interview_count / max(1, total_interview_questions)) * 100))

    # Overall calculation
    overall_percent = round(
        (0.40 * practice_percent)
        + (0.30 * quiz_percent)
        + (0.20 * review_retention_percent)
        + (0.10 * interview_percent)
    )

    # Determine weakest and strongest modules
    nodes = list((await session.scalars(select(RoadmapNode))).all())
    weakest_module_id = None
    strongest_module_id = None
    best_mastery = -1
    lowest_mastery = 101

    for node in nodes:
        node_tasks = (
            await session.scalar(
                select(func.count(LearningTask.id)).where(LearningTask.node_id == node.id)
            )
            or 1
        )
        node_done = (
            await session.scalar(
                select(func.count(UserTaskProgress.id))
                .join(LearningTask, UserTaskProgress.task_id == LearningTask.id)
                .where(
                    UserTaskProgress.user_id == user_id,
                    UserTaskProgress.status == "completed",
                    LearningTask.node_id == node.id,
                )
            )
            or 0
        )
        mastery = (node_done / node_tasks) * 100
        if mastery > best_mastery:
            best_mastery = mastery
            strongest_module_id = node.id
        if mastery < lowest_mastery:
            lowest_mastery = mastery
            weakest_module_id = node.id

    return {
        "overall_percent": overall_percent,
        "practice_percent": practice_percent,
        "quiz_percent": quiz_percent,
        "review_retention_percent": review_retention_percent,
        "interview_percent": interview_percent,
        "weakest_module_id": weakest_module_id,
        "strongest_module_id": strongest_module_id,
    }


async def weekly_stats(user_id: str, session: AsyncSession) -> list[dict]:
    """Aggregate actual study activities and tasks for the last 7 calendar days."""
    now = datetime.now(UTC)
    days = []

    for i in range(7):
        day_date = (now - timedelta(days=6 - i)).date()
        day_start = datetime.combine(day_date, datetime.min.time(), tzinfo=UTC)
        day_end = datetime.combine(day_date, datetime.max.time(), tzinfo=UTC)

        # Tasks completed on this day
        tasks_done = (
            await session.scalar(
                select(func.count(UserTaskProgress.id)).where(
                    UserTaskProgress.user_id == user_id,
                    UserTaskProgress.completed_at >= day_start,
                    UserTaskProgress.completed_at <= day_end,
                )
            )
            or 0
        )

        # Quizzes taken on this day
        quiz_scores = list(
            (
                await session.scalars(
                    select(QuizAttempt.score).where(
                        QuizAttempt.user_id == user_id,
                        QuizAttempt.created_at >= day_start,
                        QuizAttempt.created_at <= day_end,
                    )
                )
            ).all()
        )
        avg_score = round(sum(quiz_scores) / len(quiz_scores)) if quiz_scores else 0

        # Estimated study minutes from activities
        duration_sum = (
            await session.scalar(
                select(func.sum(UserActivity.duration_seconds)).where(
                    UserActivity.user_id == user_id,
                    UserActivity.created_at >= day_start,
                    UserActivity.created_at <= day_end,
                )
            )
            or 0
        )

        # Default minimum minutes if tasks or quizzes were completed
        minutes = max(round(duration_sum / 60), (tasks_done * 25) + (len(quiz_scores) * 10))

        days.append(
            {
                "date": day_date.isoformat(),
                "tasks_completed": tasks_done,
                "quiz_score": avg_score,
                "minutes_studied": minutes,
            }
        )

    return days


async def module_progress(user_id: str, session: AsyncSession) -> list[dict]:
    """Per-module breakdown with tasks done, quiz scores, and mastery percentages."""
    nodes = list((await session.scalars(select(RoadmapNode).order_by(RoadmapNode.sequence))).all())
    result = []

    for node in nodes:
        total = (
            await session.scalar(
                select(func.count(LearningTask.id)).where(LearningTask.node_id == node.id)
            )
            or 0
        )
        done = (
            await session.scalar(
                select(func.count(UserTaskProgress.id))
                .join(LearningTask, UserTaskProgress.task_id == LearningTask.id)
                .where(
                    UserTaskProgress.user_id == user_id,
                    UserTaskProgress.status == "completed",
                    LearningTask.node_id == node.id,
                )
            )
            or 0
        )

        best_quiz = await session.scalar(
            select(func.max(QuizAttempt.score)).where(
                QuizAttempt.user_id == user_id,
                QuizAttempt.node_id == node.id,
            )
        )

        task_ratio = (done / total) if total > 0 else 0
        quiz_ratio = (best_quiz / 100) if best_quiz is not None else 0
        mastery = round(((task_ratio * 0.6) + (quiz_ratio * 0.4)) * 100)

        result.append(
            {
                "node_id": node.id,
                "title": node.title,
                "tasks_done": done,
                "tasks_total": total,
                "quiz_best_score": round(best_quiz) if best_quiz is not None else None,
                "mastery_percent": mastery,
            }
        )

    return result
