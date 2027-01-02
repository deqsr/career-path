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


async def _task_counts_by_module(user_id: str, session: AsyncSession) -> tuple[dict[str, int], dict[str, int]]:
    total_rows = await session.execute(
        select(LearningTask.node_id, func.count(LearningTask.id)).group_by(LearningTask.node_id)
    )
    done_rows = await session.execute(
        select(LearningTask.node_id, func.count(UserTaskProgress.id))
        .join(LearningTask, UserTaskProgress.task_id == LearningTask.id)
        .where(UserTaskProgress.user_id == user_id, UserTaskProgress.status == "completed")
        .group_by(LearningTask.node_id)
    )
    return dict(total_rows.all()), dict(done_rows.all())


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
            select(func.count(LearningTask.id.distinct()))
            .join(UserTaskProgress, UserTaskProgress.task_id == LearningTask.id)
            .where(
                UserTaskProgress.user_id == user_id,
                UserTaskProgress.status == "completed",
            )
        )
        or 0
    )
    practice_percent = min(100, round((completed_tasks / total_tasks) * 100))

    # 2. Quiz performance + Theory (lesson completion) — combined as "Квізи & Теорія"
    average_quiz = await session.scalar(
        select(func.avg(QuizAttempt.score)).where(QuizAttempt.user_id == user_id)
    )
    raw_quiz_percent = min(100, round(average_quiz * 100)) if average_quiz is not None else 0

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
    if average_quiz is not None:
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

    total_by_module, done_by_module = await _task_counts_by_module(user_id, session)
    for node in nodes:
        mastery = (done_by_module.get(node.id, 0) / max(1, total_by_module.get(node.id, 0))) * 100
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
    first_day = (now - timedelta(days=6)).date()
    first_start = datetime.combine(first_day, datetime.min.time(), tzinfo=UTC)
    end_exclusive = datetime.combine(now.date() + timedelta(days=1), datetime.min.time(), tzinfo=UTC)

    task_day = func.date(UserTaskProgress.completed_at)
    task_rows = await session.execute(
        select(task_day, func.count(UserTaskProgress.id))
        .where(
            UserTaskProgress.user_id == user_id,
            UserTaskProgress.completed_at >= first_start,
            UserTaskProgress.completed_at < end_exclusive,
        )
        .group_by(task_day)
    )
    tasks_by_day = {str(day): count for day, count in task_rows.all()}

    quiz_day = func.date(QuizAttempt.created_at)
    quiz_rows = await session.execute(
        select(quiz_day, func.avg(QuizAttempt.score), func.count(QuizAttempt.id))
        .where(
            QuizAttempt.user_id == user_id,
            QuizAttempt.created_at >= first_start,
            QuizAttempt.created_at < end_exclusive,
        )
        .group_by(quiz_day)
    )
    quizzes_by_day = {str(day): (average, count) for day, average, count in quiz_rows.all()}

    activity_day = func.date(UserActivity.created_at)
    activity_rows = await session.execute(
        select(activity_day, func.sum(UserActivity.duration_seconds))
        .where(
            UserActivity.user_id == user_id,
            UserActivity.created_at >= first_start,
            UserActivity.created_at < end_exclusive,
        )
        .group_by(activity_day)
    )
    seconds_by_day = {str(day): seconds or 0 for day, seconds in activity_rows.all()}

    for i in range(7):
        day_date = first_day + timedelta(days=i)
        day_key = day_date.isoformat()
        tasks_done = tasks_by_day.get(day_key, 0)
        quiz_average, quiz_count = quizzes_by_day.get(day_key, (0, 0))
        avg_score = round(quiz_average * 100)
        minutes = max(round(seconds_by_day.get(day_key, 0) / 60), (tasks_done * 25) + (quiz_count * 10))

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
    total_by_module, done_by_module = await _task_counts_by_module(user_id, session)
    quiz_rows = await session.execute(
        select(QuizAttempt.node_id, func.max(QuizAttempt.score))
        .where(QuizAttempt.user_id == user_id)
        .group_by(QuizAttempt.node_id)
    )
    best_quiz_by_module = dict(quiz_rows.all())
    result = []

    for node in nodes:
        total = total_by_module.get(node.id, 0)
        done = done_by_module.get(node.id, 0)
        best_quiz = best_quiz_by_module.get(node.id)

        task_ratio = (done / total) if total > 0 else 0
        quiz_ratio = best_quiz if best_quiz is not None else 0
        mastery = round(((task_ratio * 0.6) + (quiz_ratio * 0.4)) * 100)

        result.append(
            {
                "node_id": node.id,
                "title": node.title,
                "tasks_done": done,
                "tasks_total": total,
                "quiz_best_score": round(best_quiz * 100) if best_quiz is not None else None,
                "mastery_percent": mastery,
            }
        )

    return result
