"""Seed the database with curriculum content from YAML module files.

Content is loaded from apps/api/app/content/modules/*.yaml on first startup.
Each YAML file defines a roadmap module with its lessons, tasks, quizzes,
and interview questions.
"""

from pathlib import Path

import yaml
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    InterviewQuestion,
    KnowledgeChunk,
    LearningTask,
    Lesson,
    LessonStep,
    QuizQuestion,
    RoadmapNode,
    TaskHint,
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


async def seed_if_empty(session: AsyncSession) -> None:
    """Seed the database only if no roadmap nodes exist yet."""
    existing = await session.scalar(select(RoadmapNode.id).limit(1))
    if existing:
        return

    modules = _load_yaml_modules()
    if not modules:
        return

    task_sequence = 0
    all_lessons: list[Lesson] = []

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
        session.add(node)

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

            lesson = Lesson(
                id=lesson_data["id"],
                node_id=module_data["id"],
                title=lesson_data["title"],
                outcome=lesson_data.get("outcome", ""),
                content_markdown="\n".join(content_parts),
                sequence=lesson_data.get("sequence", 1),
            )
            session.add(lesson)
            all_lessons.append(lesson)

            # --- Lesson Steps ---
            for step_order, step_data in enumerate(steps, start=1):
                step = LessonStep(
                    id=f"{lesson_data['id']}-step-{step_order}",
                    lesson_id=lesson_data["id"],
                    title=step_data["title"],
                    content_markdown=step_data.get("content", ""),
                    code_example=step_data.get("code_example"),
                    step_order=step_order,
                )
                session.add(step)

        # --- Tasks ---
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
                sequence=task_sequence,
            )
            session.add(task)

            # --- Task Hints ---
            for hint_data in task_data.get("hints", []):
                hint = TaskHint(
                    id=f"{task_data['id']}-hint-{hint_data['level']}",
                    task_id=task_data["id"],
                    hint_level=hint_data["level"],
                    content=hint_data["content"],
                )
                session.add(hint)

        # --- Quizzes ---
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
            session.add(question)

        # --- Interview Questions ---
        for iq_data in module_data.get("interview_questions", []):
            iq = InterviewQuestion(
                id=iq_data["id"],
                category=iq_data.get("category", "general"),
                question=iq_data["question"],
                model_answer=iq_data["model_answer"],
                difficulty=iq_data.get("difficulty", 1),
                node_id=module_data["id"],
            )
            session.add(iq)

    # --- Knowledge Chunks for RAG ---
    for lesson in all_lessons:
        session.add(
            KnowledgeChunk(
                id=f"chunk-{lesson.id}",
                source_type="lesson",
                source_id=lesson.id,
                content=lesson.content_markdown,
                metadata_json={"node_id": lesson.node_id, "title": lesson.title},
            )
        )

    await session.commit()
