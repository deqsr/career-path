"use client";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/api";
import { useMentorStore } from "@/lib/store";
import type { NoteTopicQuiz } from "@/lib/types";

export function NoteTopicQuizPanel({ isOpen, onClose, nodeId, lessonId, topicName }: {
  isOpen: boolean; onClose: () => void; nodeId: string | null; lessonId: string | null;
  topicName: string;
}) {
  const mentor = useMentorStore();
  const hydrate = useMentorStore((state) => state.hydrate);
  const [quiz, setQuiz] = React.useState<NoteTopicQuiz | null>(null);
  const [index, setIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<(number | null)[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => { if (isOpen) hydrate(); }, [isOpen, hydrate]);
  React.useEffect(() => { if (!isOpen) { setQuiz(null); setIndex(0); setAnswers([]); setError(null); } }, [isOpen]);

  const generate = async () => {
    if (busy) return;
    if (!nodeId && !lessonId) { setError("Прив’яжіть нотатку до теми, щоб створити квіз."); return; }
    if (!mentor.apiKey.trim() || !mentor.apiBaseUrl.trim() || !mentor.model.trim()) {
      setError("Спочатку налаштуйте AI-модель у параметрах наставника."); return;
    }
    setBusy(true); setError(null);
    try {
      const result = await api.generateNoteTopicQuiz(nodeId, lessonId, {
        api_base_url: mentor.apiBaseUrl, model: mentor.model, api_key: mentor.apiKey,
        fallback_models: mentor.fallbacks.split(",").map((value) => value.trim()).filter(Boolean).slice(0, 1),
      });
      setQuiz(result);
      setAnswers(Array(result.questions.length).fill(null));
      setIndex(0);
    } catch (failure) {
      const message = failure instanceof ApiError && failure.code === "no_note_material"
        ? "У цій темі поки немає змістовних нотаток."
        : failure instanceof ApiError && failure.code === "generation_unavailable"
          ? "AI не створив повний квіз за всіма нотатками. Перевірте підключення й спробуйте ще раз."
          : failure instanceof Error ? failure.message : "Не вдалося створити квіз.";
      setError(message);
    } finally { setBusy(false); }
  };

  const question = quiz?.questions[index];
  const selected = answers[index];
  const complete = quiz && index >= quiz.questions.length;
  const correct = quiz?.questions.reduce((sum, item, position) => sum + Number(answers[position] === item.correct_index), 0) ?? 0;

  return <Modal isOpen={isOpen} onClose={onClose} title="Active Recall · квіз за нотатками теми">
    <div className="max-h-[75vh] space-y-4 overflow-y-auto text-sm">
      <p className="text-stone-600">Тема: <strong>{topicName}</strong>. AI створить конкретне питання з кожної змістовної нотатки цієї теми.</p>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
      {!quiz && <button type="button" onClick={generate} disabled={busy}
        className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
        {busy ? "Створюємо питання за всіма нотатками…" : "Створити квіз з AI"}
      </button>}
      {quiz && <p className="text-stone-600">Нотатки: {quiz.source_count} · Питання: {quiz.questions.length}
        {quiz.skipped_empty_count > 0 && ` · Без достатнього змісту: ${quiz.skipped_empty_count}`}</p>}
      {question && <section className="space-y-4 rounded-xl border border-stone-200 p-4">
        <p className="text-xs font-semibold text-indigo-700">Питання {index + 1} з {quiz?.questions.length} · {question.source_title}</p>
        <h3 className="text-base font-bold text-stone-900 whitespace-pre-wrap">{question.prompt}</h3>
        <div className="space-y-2">{question.options.map((option, optionIndex) => <button key={optionIndex} type="button"
          disabled={selected !== null && selected !== undefined}
          onClick={() => setAnswers((current) => current.map((answer, position) => position === index ? optionIndex : answer))}
          className={`block w-full rounded-lg border p-3 text-left disabled:cursor-default ${selected !== null && selected !== undefined && optionIndex === question.correct_index
            ? "border-emerald-500 bg-emerald-50" : selected === optionIndex ? "border-rose-500 bg-rose-50" : "border-stone-200"}`}>
          {option}
        </button>)}</div>
        {selected !== null && selected !== undefined && <div role="status" className="space-y-2 rounded-lg bg-stone-50 p-3">
          <p className="font-semibold">{selected === question.correct_index ? "Правильно" : "Потрібно повторити"}</p>
          <p>{question.explanation}</p>
          <blockquote className="border-l-2 border-indigo-300 pl-3 text-stone-600 whitespace-pre-wrap">
            З нотатки: {question.source_quote}
          </blockquote>
          <button type="button" onClick={() => setIndex((current) => current + 1)}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">{index + 1 === quiz?.questions.length ? "Показати результат" : "Наступне питання"}</button>
        </div>}
      </section>}
      {complete && <section className="space-y-3 rounded-xl bg-emerald-50 p-4" role="status">
        <p className="text-lg font-bold">Результат: {correct} з {quiz.questions.length}</p>
        <p>Питання створено з ваших нотаток. Цей тренувальний квіз не змінює графік повторення.</p>
        <button type="button" onClick={generate} disabled={busy} className="rounded-lg border border-emerald-700 px-4 py-2 font-semibold">Створити новий варіант</button>
      </section>}
    </div>
  </Modal>;
}
