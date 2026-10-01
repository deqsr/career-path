"""Seed the database with curriculum content from YAML module files.

Content is loaded from apps/api/app/content/modules/*.yaml on first startup.
Each YAML file defines a roadmap module with its lessons, tasks, quizzes,
and interview questions.
"""

from pathlib import Path

import yaml
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    InterviewQuestion,
    KnowledgeChunk,
    LearningTask,
    Lesson,
    LessonStep,
    QuizQuestion,
    ReinforcementTask,
    ReviewCard,
    RoadmapNode,
    TaskHint,
    UserLessonProgress,
    UserTaskProgress,
)

MODULES_DIR = Path(__file__).parent / "modules"


def load_yaml_modules() -> list[dict]:
    """Load and sort all module YAML files by sequence number."""
    modules = []
    for yaml_file in sorted(MODULES_DIR.glob("*.yaml")):
        with open(yaml_file, encoding="utf-8") as f:
            data = yaml.safe_load(f)
            if data and isinstance(data, dict):
                modules.append(data)
    modules.sort(key=lambda m: m.get("sequence", 0))
    return modules


_load_yaml_modules = load_yaml_modules


async def sync_curriculum(session: AsyncSession) -> None:
    """Sync and update the database curriculum with latest content from YAML files."""
    modules = _load_yaml_modules()
    if not modules:
        return

    task_sequence = 0
    all_lessons: list[Lesson] = []

    # Shift existing node sequences to negative values to avoid collision during re-sequencing
    from sqlalchemy import update
    await session.execute(update(RoadmapNode).values(sequence=RoadmapNode.sequence - 1000))
    await session.flush()

    for module_data in modules:

        # --- Roadmap Node ---
        node = RoadmapNode(
            id=module_data["id"],
            title=module_data["title"],
            summary=module_data["summary"],
            sequence=module_data["sequence"],
            estimated_hours=module_data["estimated_hours"],
            prerequisites=module_data.get("prerequisites", []),
            market_relevance=module_data.get("market_relevance", ""),
        )
        await session.merge(node)

        # --- Lessons ---
        for lesson_data in module_data.get("lessons", []):
            # Build full markdown content from steps
            steps = lesson_data.get("steps", [])
            content_parts = [f"# {lesson_data['title']}\n"]
            if lesson_data.get("outcome"):
                content_parts.append(f"**Результат:** {lesson_data['outcome']}\n")
            for step in steps:
                content_parts.append(f"\n## {step['title']}\n")
                if step.get("content"):
                    content_parts.append(step["content"])
                if step.get("code_example"):
                    content_parts.append(f"\n```python\n{step['code_example'].strip()}\n```\n")

            full_content = lesson_data.get("content_markdown") or "\n".join(content_parts)
            lesson = Lesson(
                id=lesson_data["id"],
                node_id=module_data["id"],
                title=lesson_data["title"],
                outcome=lesson_data.get("outcome", ""),
                content_markdown=full_content,
                sequence=lesson_data.get("sequence", 1),
            )
            await session.merge(lesson)
            all_lessons.append(lesson)

            # --- Lesson Steps ---
            valid_step_ids = []
            for step_order, step_data in enumerate(steps, start=1):
                step_id = f"{lesson_data['id']}-step-{step_order}"
                valid_step_ids.append(step_id)
                step = LessonStep(
                    id=step_id,
                    lesson_id=lesson_data["id"],
                    title=step_data["title"],
                    content_markdown=step_data.get("content", ""),
                    code_example=step_data.get("code_example"),
                    step_order=step_order,
                    micro_task=step_data.get("micro_task"),
                )
                await session.merge(step)

            if valid_step_ids:
                await session.execute(
                    delete(LessonStep)
                    .where(LessonStep.lesson_id == lesson_data["id"])
                    .where(LessonStep.id.not_in(valid_step_ids))
                )

        # Clean up orphaned lessons for this module
        valid_lesson_ids = [l["id"] for l in module_data.get("lessons", [])]
        if valid_lesson_ids:
            orphaned_lesson_ids = list((await session.scalars(
                select(Lesson.id)
                .where(Lesson.node_id == module_data["id"])
                .where(Lesson.id.not_in(valid_lesson_ids))
            )).all())
            if orphaned_lesson_ids:
                await session.execute(
                    delete(LessonStep).where(LessonStep.lesson_id.in_(orphaned_lesson_ids))
                )
                await session.execute(
                    delete(UserLessonProgress).where(UserLessonProgress.lesson_id.in_(orphaned_lesson_ids))
                )
                await session.execute(
                    delete(Lesson).where(Lesson.id.in_(orphaned_lesson_ids))
                )

        # --- Tasks ---
        valid_task_ids = [t["id"] for t in module_data.get("tasks", [])]
        if valid_task_ids:
            orphaned_task_ids = list((await session.scalars(
                select(LearningTask.id)
                .where(LearningTask.node_id == module_data["id"])
                .where(LearningTask.id.not_in(valid_task_ids))
            )).all())
            if orphaned_task_ids:
                await session.execute(
                    delete(TaskHint).where(TaskHint.task_id.in_(orphaned_task_ids))
                )
                await session.execute(
                    delete(UserTaskProgress).where(UserTaskProgress.task_id.in_(orphaned_task_ids))
                )
                await session.execute(
                    delete(ReviewCard).where(ReviewCard.source_id.in_(orphaned_task_ids))
                )
                await session.execute(
                    delete(LearningTask).where(LearningTask.id.in_(orphaned_task_ids))
                )

        for task_data in module_data.get("tasks", []):
            task_sequence += 1
            task = LearningTask(
                id=task_data["id"],
                node_id=module_data["id"],
                title=task_data["title"],
                brief=task_data.get(
                    "brief",
                    "Виконайте самостійно. Після першої спроби попросіть "
                    "наставника дати найменшу корисну підказку.",
                ),
                task_kind=task_data.get("task_kind", "code"),
                estimated_minutes=task_data.get("estimated_minutes", 30),
                acceptance_criteria=task_data.get("acceptance_criteria", []),
                starter_code=task_data.get("starter_code"),
                solution_code=task_data.get("solution_code"),
                solution_explanation=task_data.get("solution_explanation"),
                sequence=task_sequence,
                prerequisites=task_data.get("prerequisites", []),
                target_lesson_id=task_data.get("target_lesson_id"),
                bonus_xp=task_data.get("bonus_xp", 50),
                decomposition_steps=task_data.get("decomposition_steps", []),
            )
            await session.merge(task)

            # --- Task Hints ---
            for idx, hint_data in enumerate(task_data.get("hints", []), start=1):
                if isinstance(hint_data, dict):
                    hint_lvl = hint_data.get("level", idx)
                    hint_text = hint_data.get("content", "")
                else:
                    hint_lvl = idx
                    hint_text = str(hint_data)
                hint = TaskHint(
                    id=f"{task_data['id']}-hint-{hint_lvl}",
                    task_id=task_data["id"],
                    hint_level=hint_lvl,
                    content=hint_text,
                )
                await session.merge(hint)

        # --- Quizzes ---
        valid_quiz_ids = [q["id"] for q in module_data.get("quizzes", [])]
        if valid_quiz_ids:
            orphaned_quiz_ids = list((await session.scalars(
                select(QuizQuestion.id)
                .where(QuizQuestion.node_id == module_data["id"])
                .where(QuizQuestion.id.not_in(valid_quiz_ids))
            )).all())
            if orphaned_quiz_ids:
                await session.execute(
                    delete(QuizQuestion).where(QuizQuestion.id.in_(orphaned_quiz_ids))
                )

        for quiz_data in module_data.get("quizzes", []):
            question = QuizQuestion(
                id=quiz_data["id"],
                node_id=module_data["id"],
                prompt=quiz_data["prompt"],
                options=quiz_data["options"],
                correct_index=quiz_data["correct_index"],
                explanation=quiz_data["explanation"],
                difficulty=quiz_data.get("difficulty", 1),
            )
            await session.merge(question)

        # --- Interview Questions ---
        valid_iq_ids = [iq["id"] for iq in module_data.get("interview_questions", [])]
        if valid_iq_ids:
            orphaned_iq_ids = list((await session.scalars(
                select(InterviewQuestion.id)
                .where(InterviewQuestion.node_id == module_data["id"])
                .where(InterviewQuestion.id.not_in(valid_iq_ids))
            )).all())
            if orphaned_iq_ids:
                await session.execute(
                    delete(InterviewQuestion).where(InterviewQuestion.id.in_(orphaned_iq_ids))
                )

        for iq_data in module_data.get("interview_questions", []):
            iq = InterviewQuestion(
                id=iq_data["id"],
                category=iq_data.get("category", "general"),
                question=iq_data["question"],
                model_answer=iq_data["model_answer"],
                difficulty=iq_data.get("difficulty", 1),
                node_id=module_data["id"],
                grade=iq_data.get("grade")
                or ("Junior" if iq_data.get("difficulty", 1) <= 1 else "Strong Junior"),
                company_type=iq_data.get("company_type") or "Fintech / Product SaaS",
                key_points=iq_data.get("key_points") or [],
                red_flags=iq_data.get("red_flags") or [],
                star_example=iq_data.get("star_example"),
            )
            await session.merge(iq)

        # --- Reinforcement Tasks ---
        valid_rf_ids = [rf["id"] for rf in module_data.get("reinforcement_tasks", [])]
        if valid_rf_ids:
            orphaned_rf_ids = list((await session.scalars(
                select(ReinforcementTask.id)
                .where(ReinforcementTask.node_id == module_data["id"])
                .where(ReinforcementTask.id.not_in(valid_rf_ids))
            )).all())
            if orphaned_rf_ids:
                await session.execute(
                    delete(ReinforcementTask).where(ReinforcementTask.id.in_(orphaned_rf_ids))
                )

        for rf_data in module_data.get("reinforcement_tasks", []):
            rf_task = ReinforcementTask(
                id=rf_data["id"],
                node_id=module_data["id"],
                title=rf_data["title"],
                prompt=rf_data["prompt"],
                task_kind=rf_data.get("task_kind", "code"),
                starter_code=rf_data.get("starter_code"),
                solution_criteria=rf_data.get("solution_criteria", []),
                bonus_xp=rf_data.get("bonus_xp", 30),
                cooldown_days=rf_data.get("cooldown_days", 7),
            )
            await session.merge(rf_task)

    # --- Knowledge Chunks for RAG ---

    for lesson in all_lessons:
        chunk = KnowledgeChunk(
            id=f"chunk-{lesson.id}",
            source_type="lesson",
            source_id=lesson.id,
            content=lesson.content_markdown,
            metadata_json={"node_id": lesson.node_id, "title": lesson.title},
        )
        await session.merge(chunk)

    await session.commit()


async def seed_if_empty(session: AsyncSession) -> None:
    """Seed or update database curriculum content."""
    await sync_curriculum(session)


if __name__ == "__main__":
    import asyncio
    from app.db.session import SessionLocal

    async def _run():
        async with SessionLocal() as session:
            print("Syncing curriculum from YAML files...")
            await sync_curriculum(session)
            print("Curriculum sync completed successfully!")

    asyncio.run(_run())

