from app.content.seed import load_yaml_modules


def test_seed_has_all_nine_curriculum_modules() -> None:
    modules = load_yaml_modules()
    assert len(modules) == 9

    # Verify sequential ordering
    sequences = [m["sequence"] for m in modules]
    assert sequences == [1, 2, 3, 4, 5, 6, 7, 8, 9]

    # Verify all expected module IDs exist
    expected_ids = {
        "python-core",
        "engineering-habits",
        "problem-solving",
        "web-api",
        "postgresql",
        "delivery-security",
        "ai-backend",
        "async-architecture",
        "portfolio-job",
    }
    actual_ids = {m["id"] for m in modules}
    assert actual_ids == expected_ids



def test_every_module_has_lessons_steps_and_tasks() -> None:
    modules = load_yaml_modules()

    total_lessons = 0
    total_steps = 0
    total_tasks = 0
    total_quizzes = 0
    total_interviews = 0

    for m in modules:
        assert "title" in m and len(m["title"]) > 3
        assert "summary" in m and len(m["summary"]) > 10
        assert "market_relevance" in m and len(m["market_relevance"]) > 10
        assert m["estimated_hours"] > 0

        # Lessons & Steps
        lessons = m.get("lessons", [])
        assert len(lessons) >= 1, f"Module {m['id']} has no lessons"
        total_lessons += len(lessons)

        for lesson in lessons:
            assert "title" in lesson
            assert "outcome" in lesson
            steps = lesson.get("steps", [])
            assert len(steps) >= 1, f"Lesson {lesson.get('id')} in {m['id']} has no steps"
            total_steps += len(steps)
            for step in steps:
                assert "title" in step
                assert "content" in step and len(step["content"]) > 0

        # Tasks
        tasks = m.get("tasks", [])
        assert len(tasks) >= 2, f"Module {m['id']} should have at least 2 practical tasks"
        total_tasks += len(tasks)
        for task in tasks:
            assert "title" in task
            assert "brief" in task and len(task["brief"]) > 10
            assert "acceptance_criteria" in task and len(task["acceptance_criteria"]) >= 1

        # Quizzes
        quizzes = m.get("quizzes", [])
        assert len(quizzes) >= 2, f"Module {m['id']} should have at least 2 quiz questions"
        total_quizzes += len(quizzes)
        for quiz in quizzes:
            assert "prompt" in quiz
            assert "options" in quiz and len(quiz["options"]) >= 3
            assert 0 <= quiz["correct_index"] < len(quiz["options"])

        # Interview questions
        interviews = m.get("interview_questions", [])
        total_interviews += len(interviews)

    assert total_lessons >= 63, f"Expected >=63 lessons, got {total_lessons}"
    assert total_steps >= 230, f"Expected >=230 steps, got {total_steps}"
    assert total_tasks >= 90, f"Expected >=90 tasks, got {total_tasks}"
    assert total_quizzes >= 89, f"Expected >=89 quizzes, got {total_quizzes}"
    assert total_interviews >= 40, f"Expected >=40 interviews, got {total_interviews}"

