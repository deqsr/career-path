"use client";

import { isNotesOffline, useNotesOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/api";
import { NoteAIConsent } from "./NoteAIConsent";
import { useNoteAIPreview } from "./noteAIPreview";
import { useMentorStore } from "@/lib/store";
import type { NoteTopicQuiz } from "@/lib/types";

export function NoteTopicQuizPanel({ isOpen, onClose, nodeId, lessonId, topicName }: {
  isOpen: boolean; onClose: () => void; nodeId: string | null; lessonId: string | null;
  topicName: string;
}) {
  const { locale } = useTranslation();
  const offline = useNotesOffline();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const hydrate = useMentorStore((state) => state.hydrate);
  const [quiz, setQuiz] = React.useState<NoteTopicQuiz | null>(null);
  const [index, setIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<(number | null)[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [showGeneration, setShowGeneration] = React.useState(false);
  const gate = useNoteAIPreview(isOpen, nodeId || lessonId ? JSON.stringify([nodeId, lessonId]) : "",
    () => api.previewNoteTopicQuiz(nodeId, lessonId),
    preview => preview.scope === "module_notes" && typeof preview.topic_id === "string" && preview.content_limit_chars === 5000 &&
      Array.isArray(preview.sources) && preview.sources.length > 0 &&
      preview.source_count === preview.sources.length && Number.isInteger(preview.skipped_empty_count) &&
      preview.skipped_empty_count >= 0 &&
      preview.sources.every(source => typeof source?.source_label === "string" &&
        typeof source.title === "string" && typeof source.content === "string" && typeof source.truncated === "boolean") &&
      new Set(preview.sources.map(source => source.source_label)).size === preview.sources.length);

  React.useEffect(() => { if (isOpen) hydrate(); }, [isOpen, hydrate]);
  React.useEffect(() => { if (!isOpen) { setQuiz(null); setIndex(0); setAnswers([]); setError(null); setShowGeneration(false); } }, [isOpen]);

  const generate = async () => {
    if (busy || isNotesOffline()) return;
    const approval = gate.takeConsent();
    if (!approval) return;
    setBusy(true); setError(null);
    try {
      const result = await api.generateNoteTopicQuiz(nodeId, lessonId, approval);
      if (!gate.isCurrent()) return;
      setQuiz(result);
      setAnswers(Array(result.questions.length).fill(null));
      setIndex(0);
      setShowGeneration(false);
    } catch (failure) {
      if (!gate.isCurrent()) return;
      const message = failure instanceof ApiError && failure.code === "no_note_material"
        ? t("У цій темі поки немає змістовних нотаток.", "No substantive notes for this topic yet.")
        : failure instanceof ApiError && failure.code === "source_changed"
          ? t("Джерело змінилося. Перегляньте точні дані знову.", "The source changed. Preview the exact data again.")
          : t("Створення квізу не підтверджено. Перегляньте дані знову перед повтором.", "Quiz generation was not confirmed. Preview the data again before retrying.");
      setError(message);
    } finally { setBusy(false); }
  };

  const question = quiz?.questions[index];
  const selected = answers[index];
  const complete = quiz && index >= quiz.questions.length;
  const correct = quiz?.questions.reduce((sum, item, position) => sum + Number(answers[position] === item.correct_index), 0) ?? 0;

  return <Modal isOpen={isOpen} onClose={onClose} title={t("Active Recall · квіз за нотатками теми", "Active Recall · topic notes quiz")}>
    <div className="max-h-[75vh] space-y-4 overflow-y-auto text-sm">
      <p className="text-stone-600">{t("Тема:", "Topic:")} <strong>{topicName}</strong>. {t("AI може створити по одному українськомовному питанню з кожної змістовної нотатки всього модуля. Перевірте перелік; попередній перегляд зберігає оригінальну мову нотаток.", "AI can generate one Ukrainian-language question per substantive note in the entire module. Review the list first; the preview preserves your original note text.")}</p>
      {offline && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-950">{t("Немає з’єднання. Завантажений тренувальний квіз доступний; нова генерація потребує зв’язку.", "No connection. The loaded practice quiz remains available; new generation needs connectivity.")}</p>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
      {(!quiz || showGeneration) && <>
        {gate.previewFailed && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">{t("Попередній перегляд не підтверджено. AI не викликано.", "Preview was not confirmed. No AI request was made.")}</p>}
        <NoteAIConsent
          scope={t("Усі змістовні збережені нотатки цього модуля (включно з нотатками, прив’язаними до його уроків): назва й до 5 000 символів кожної. Перед підтвердженням перевірте весь перелік; дані надсилаються групами до чотирьох нотаток.", "All substantive saved notes in this module, including notes linked through its lessons: title and up to 5,000 characters each. Review the entire list before consenting; the data are sent in groups of up to four notes.") +
            (gate.preview ? t(` Нотаток: ${gate.preview.source_count}; пропущено порожніх: ${gate.preview.skipped_empty_count}; обрізано: ${gate.preview.sources.filter(source => source.truncated).length}.`, ` Notes: ${gate.preview.source_count}; insufficient content: ${gate.preview.skipped_empty_count}; truncated: ${gate.preview.sources.filter(source => source.truncated).length}.`) : "")}
          model={gate.model} fallbackModel={gate.fallbackModel} destination={gate.destination}
          previewText={gate.preview ? Array.from({ length: Math.ceil(gate.preview.sources.length / 4) }, (_, batch) =>
            JSON.stringify({ notes: gate.preview!.sources.slice(batch * 4, batch * 4 + 4)
              .map(({ source_label, title, content }) => ({ source_label, title, content })) }, null, 2)).join("\n\n") : null}
          previewLoading={gate.previewLoading} previewAvailable={gate.previewAvailable}
          busy={busy} offline={offline} consent={gate.consent}
          onPreview={gate.prepare} onConsent={gate.check} onSend={generate}
          sendLabel={t("Підтвердити й створити квіз", "Consent and generate quiz")}
        />
      </>}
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
        <button type="button" onClick={() => setShowGeneration(true)} disabled={busy || offline || showGeneration} className="rounded-lg border border-emerald-700 px-4 py-2 font-semibold">{t("Переглянути дані для нового варіанта", "Preview data for another version")}</button>
      </section>}
    </div>
  </Modal>;
}
