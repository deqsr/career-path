from app.api.routes.assessment import serialize_question
from app.db.models import QuizQuestion


def test_quiz_question_does_not_leak_answer_before_submission() -> None:
    question = QuizQuestion(
        id="q-test",
        node_id="python-core",
        prompt="Тест",
        options=["A", "B"],
        correct_index=1,
        explanation="Пояснення",
    )

    payload = serialize_question(question)

    assert payload == {
        "id": "q-test",
        "node_id": "python-core",
        "prompt": "Тест",
        "options": ["A", "B"],
    }
