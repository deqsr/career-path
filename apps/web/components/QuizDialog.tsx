"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { DiagnosticQuestion, QuizResult } from "@/lib/types";

type Props = { nodeId: string; nodeTitle: string; onClose: () => void; onSubmitted: () => void };

export function QuizDialog({ nodeId, nodeTitle, onClose, onSubmitted }: Props) {
  const [questions, setQuestions] = useState<DiagnosticQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void api.nodeQuiz(nodeId).then((data) => setQuestions(data.questions)).catch((cause: Error) => setError(cause.message));
  }, [nodeId]);

  async function submit() {
    setError("");
    try {
      const response = await api.submitNodeQuiz(nodeId, Object.entries(answers).map(([question_id, selected_index]) => ({ question_id, selected_index })));
      setResult(response);
      onSubmitted();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося перевірити квіз.");
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section aria-labelledby="quiz-title" aria-modal="true" className="modal" role="dialog">
        <div className="section-heading">
          <div><p className="eyebrow">Квіз модуля</p><h2 id="quiz-title">{nodeTitle}</h2></div>
          <button className="button small" onClick={onClose} type="button">Закрити</button>
        </div>
        <p>Це коротке пригадування без підказок. Після відповідей ви побачите пояснення, а не лише бал.</p>
        {error ? <p className="status">{error}</p> : null}
        {result ? (
          <div>
            <p className="quiz-score">{result.score}%</p>
            <p>{result.next_step}</p>
            {result.feedback.map((item) => <p className={item.correct ? "feedback correct" : "feedback"} key={item.question_id}>{item.correct ? "✓" : "→"} {item.explanation}</p>)}
            <button className="button primary" onClick={onClose} type="button">Повернутися до практики</button>
          </div>
        ) : questions.map((question) => (
          <fieldset key={question.id} style={{ border: 0, padding: 0, margin: "22px 0" }}>
            <legend><strong>{question.prompt}</strong></legend>
            <div className="quiz-options">
              {question.options.map((option, index) => (
                <label className="quiz-option" key={option}>
                  <input checked={answers[question.id] === index} name={question.id} onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: index }))} type="radio" />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        {!result ? <button className="button primary" disabled={questions.length === 0 || Object.keys(answers).length !== questions.length} onClick={() => void submit()} type="button">Перевірити розуміння</button> : null}
      </section>
    </div>
  );
}
