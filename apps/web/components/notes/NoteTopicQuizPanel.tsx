"use client";

import { isNotesOffline, useNotesOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/api";
import { useMentorStore } from "@/lib/store";
import type { NoteTopicQuiz } from "@/lib/types";

export function NoteTopicQuizPanel({ isOpen, onClose, nodeId, lessonId, topicName }: {
  isOpen: boolean; onClose: () => void; nodeId: string | null; lessonId: string | null;
  topicName: string;
}) {
  const { locale } = useTranslation();
  const offline = useNotesOffline();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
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
    if (busy || isNotesOffline()) return;
    if (!nodeId && !lessonId) { setError(t("Прив’яжіть нотатку до теми, щоб створити квіз.", "Link the note to a topic before making a quiz.")); return; }
    if (!mentor.apiKey.trim() || !mentor.apiBaseUrl.trim() || !mentor.model.trim()) {
      setError(t("Спочатку налаштуйте AI-модель у параметрах наставника.", "Configure an AI model in mentor settings first.")); return;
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
        ? t("У цій темі поки немає змістовних нотаток.", "No substantive notes for this topic yet.")
        : failure instanceof ApiError && failure.code === "generation_unavailable"
          ? t("AI не створив повний квіз за всіма нотатками. Перевірте підключення й спробуйте ще раз.", "AI did not create a full quiz from all notes. Check the connection and retry.")
          : failure instanceof Error ? failure.message : t("Не вдалося створити квіз.", "Could not create quiz.");
      setError(message);
    } finally { setBusy(false); }
  };

  const question = quiz?.questions[index];
  const selected = answers[index];
  const complete = quiz && index >= quiz.questions.length;
  const correct = quiz?.questions.reduce((sum, item, position) => sum + Number(answers[position] === item.correct_index), 0) ?? 0;

  return <Modal isOpen={isOpen} onClose={onClose} title={t("Active Recall · квіз за нотатками теми", "Active Recall · topic notes quiz")}>
    <div className="max-h-[75vh] space-y-4 overflow-y-auto text-sm">
      <p className="text-stone-600">{t("Тема:", "Topic:")} <strong>{topicName}</strong>. {t("AI створить конкретне питання з кожної змістовної нотатки цієї теми.", "AI generates a concrete question from each substantive note in this topic.")}</p>
      {offline && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-950">{t("Немає з’єднання. Завантажений тренувальний квіз доступний; нова генерація потребує зв’язку.", "No connection. The loaded practice quiz remains available; new generation needs connectivity.")}</p>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
      {!quiz && <button type="button" onClick={generate} disabled={busy || offline}
        className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
        {busy ? t("Створюємо питання за всіма нотатками…", "Generating questions from all notes…") : t("Створити квіз з AI", "Create AI quiz")}
      </button>}
      {quiz && <p className="text-stone-600">{t("Нотатки:", "Notes:")} {quiz.source_count} · {t("Питання:", "Questions:")} {quiz.questions.length}
        {quiz.skipped_empty_count > 0 && ` · ${t("Без достатнього змісту:", "Insufficient content:")} ${quiz.skipped_empty_count}`}</p>}
      {question && <section className="space-y-4 rounded-xl border border-stone-200 p-4">
        <p className="text-xs font-semibold text-indigo-700">{t("Питання", "Question")} {index + 1} {t("з", "of")} {quiz?.questions.length} · {question.source_title}</p>
        <h3 className="text-base font-bold text-stone-900 whitespace-pre-wrap">{question.prompt}</h3>
        <div className="space-y-2">{question.options.map((option, optionIndex) => <button key={optionIndex} type="button"
          disabled={selected !== null && selected !== undefined}
          onClick={() => setAnswers((current) => current.map((answer, position) => position === index ? optionIndex : answer))}
          className={`block w-full rounded-lg border p-3 text-left disabled:cursor-default ${selected !== null && selected !== undefined && optionIndex === question.correct_index
            ? "border-emerald-500 bg-emerald-50" : selected === optionIndex ? "border-rose-500 bg-rose-50" : "border-stone-200"}`}>
          {option}
        </button>)}</div>
        {selected !== null && selected !== undefined && <div role="status" className="space-y-2 rounded-lg bg-stone-50 p-3">
          <p className="font-semibold">{selected === question.correct_index ? t("Правильно", "Correct") : t("Потрібно повторити", "Review needed")}</p>
          <p>{question.explanation}</p>
          <blockquote className="border-l-2 border-indigo-300 pl-3 text-stone-600 whitespace-pre-wrap">
            {t("З нотатки:", "From the note:")} {question.source_quote}
          </blockquote>
          <button type="button" onClick={() => setIndex((current) => current + 1)}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">{index + 1 === quiz?.questions.length ? t("Показати результат", "Show result") : t("Наступне питання", "Next question")}</button>
        </div>}
      </section>}
      {complete && <section className="space-y-3 rounded-xl bg-emerald-50 p-4" role="status">
        <p className="text-lg font-bold">{t("Результат:", "Result:")} {correct} {t("з", "of")} {quiz.questions.length}</p>
        <p>{t("Питання створено з ваших нотаток. Цей тренувальний квіз не змінює графік повторення.", "Questions are generated from your notes. This practice quiz does not change the review schedule.")}</p>
        <button type="button" onClick={generate} disabled={busy || offline} className="rounded-lg border border-emerald-700 px-4 py-2 font-semibold">{t("Створити новий варіант", "Create another version")}</button>
      </section>}
    </div>
  </Modal>;
}
