"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { DiagnosticQuestion } from "@/lib/types";

type Props = { onClose: () => void };

export function Diagnostic({ onClose }: Props) {
  const [questions, setQuestions] = useState<DiagnosticQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ recommendations: { node_id: string; score: number; action: string }[]; message: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void api.diagnostic().then((data) => setQuestions(data.questions)).catch((cause: Error) => setError(cause.message));
  }, []);

  async function submit() {
    try {
      const response = await api.submitDiagnostic(Object.entries(answers).map(([question_id, selected_index]) => ({ question_id, selected_index })));
      setResult(response);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося зберегти діагностику.");
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="diagnostic-title">
        <div className="section-heading">
          <div><p className="eyebrow">Стартова діагностика</p><h2 id="diagnostic-title">Знайдемо наступний корисний крок</h2></div>
          <button className="button small" type="button" onClick={onClose}>Закрити</button>
        </div>
        {error && <p className="status">{error}</p>}
        {!result && questions.map((question) => (
          <fieldset key={question.id} style={{ border: 0, padding: 0, margin: "22px 0" }}>
            <legend><strong>{question.prompt}</strong></legend>
            <div className="quiz-options">
              {question.options.map((option, index) => (
                <label className="quiz-option" key={option}>
                  <input
                    checked={answers[question.id] === index}
                    name={question.id}
                    onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: index }))}
                    type="radio"
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        {result ? (
          <div>
            <p>{result.message}</p>
            {result.recommendations.map((item) => <p key={item.node_id}><strong>{item.node_id}: {item.score}%.</strong> {item.action}</p>)}
            <button className="button primary" type="button" onClick={onClose}>Повернутися до маршруту</button>
          </div>
        ) : (
          <button className="button primary" disabled={Object.keys(answers).length !== questions.length || questions.length === 0} type="button" onClick={() => void submit()}>
            Побудувати мій стартовий план
          </button>
        )}
      </section>
    </div>
  );
}
