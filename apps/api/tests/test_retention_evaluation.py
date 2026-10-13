from app.api.schemas.retention import ChoiceAnswer, PredictOutput, ShortAnswer
from app.services.review_evaluation import evaluate_answer


def test_choice_uses_option_id_not_position() -> None:
    spec = {"options": [{"option_id": "a", "text": "wrong", "misconception": "Confuses two rules"},
                        {"option_id": "b", "text": "right"}], "correct_option_id": "b"}
    result = evaluate_answer("choice", ChoiceAnswer(kind="choice", option_id="a"), spec)
    assert result.status == "incorrect"
    assert "Confuses" in result.feedback
    assert evaluate_answer("choice", ChoiceAnswer(kind="choice", option_id="b"), spec).status == "correct"


def test_output_normalization_is_explicit() -> None:
    spec = {"expected_stdout": "A\r\n", "normalize_final_newline": True}
    answer = PredictOutput(kind="predict_output", stdout="A")
    assert evaluate_answer("predict_output", answer, spec).status == "correct"
    spec["normalize_final_newline"] = False
    assert evaluate_answer("predict_output", answer, spec).status == "incorrect"


def test_unknown_choice_and_short_answer_are_not_guessed_correct() -> None:
    spec = {"options": [{"option_id": "a", "text": "A"}], "correct_option_id": "a"}
    assert evaluate_answer("choice", ChoiceAnswer(kind="choice", option_id="other"), spec).status == "invalid"
    assert evaluate_answer("short_answer", ShortAnswer(kind="short_answer", text="My answer"), {}).status == "unavailable"
