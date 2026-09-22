from collections import Counter

from app.content.seed import LESSON_CONTENT, NODES, QUIZZES, TASKS


def test_seed_has_a_complete_first_learning_path() -> None:
    node_ids = {node["id"] for node in NODES}
    task_counts = Counter(task[1] for task in TASKS)
    quiz_counts = Counter(question[1] for question in QUIZZES)

    assert len(NODES) == 8
    assert len(TASKS) >= 24
    assert all(task_counts[node_id] >= 2 for node_id in node_ids)
    assert all(quiz_counts[node_id] >= 2 for node_id in node_ids)
    assert set(LESSON_CONTENT) == node_ids
    assert all(len(content) > 500 for content in LESSON_CONTENT.values())


def test_tasks_only_reference_known_roadmap_nodes() -> None:
    node_ids = {node["id"] for node in NODES}
    assert {task[1] for task in TASKS} <= node_ids
    assert {question[1] for question in QUIZZES} <= node_ids
