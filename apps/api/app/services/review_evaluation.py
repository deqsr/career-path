"""Deterministic evaluation with no confidence or rating input."""

from dataclasses import dataclass

from app.api.schemas.retention import AnswerPayload, ChoiceAnswer, PredictOutput


@dataclass(frozen=True)
class EvaluationResult:
    status: str
    feedback: str
    method: str = "deterministic"


def _normalized_output(value: str, normalize_final_newline: bool) -> str:
    value = value.replace("\r\n", "\n")
    return value.removesuffix("\n") if normalize_final_newline else value


def evaluate_answer(kind: str, answer: AnswerPayload, response_spec: dict) -> EvaluationResult:
    if kind != answer.kind:
        return EvaluationResult("invalid", "Answer kind does not match the assigned item")
    if kind == "choice" and isinstance(answer, ChoiceAnswer):
        options = {option["option_id"]: option for option in response_spec.get("options") or []}
        if answer.option_id not in options:
            return EvaluationResult("invalid", "Unknown option ID")
        correct = answer.option_id == response_spec.get("correct_option_id")
        if correct:
            return EvaluationResult("correct", "Правильно: обраний варіант відповідає умові.")
        return EvaluationResult("incorrect", options[answer.option_id].get("misconception") or "Спробуйте інший приклад цього правила.")
    if kind == "predict_output" and isinstance(answer, PredictOutput):
        expected = response_spec.get("expected_stdout")
        if not isinstance(expected, str):
            return EvaluationResult("unavailable", "Еталон виводу тимчасово недоступний")
        actual = "" if answer.no_output else answer.stdout or ""
        normalize_final_newline = response_spec.get("normalize_final_newline") is True
        correct = _normalized_output(actual, normalize_final_newline) == _normalized_output(expected, normalize_final_newline)
        return EvaluationResult("correct" if correct else "incorrect",
                                "Вивід збігається." if correct else "Вивід не збігається: перевірте кожен символ.")
    # Open answers need rubric grading; code needs a trusted sandbox checker.
    return EvaluationResult("unavailable", "Автоматична перевірка недоступна; можлива явна самоперевірка.", "unavailable")
