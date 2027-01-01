"use client";

import * as React from "react";
import { getMentorFallbackReason, type MentorFallbackReason } from "./fallback";
import { buildComparisonHandoff, comparisonChecklist, exportModelLabel, type ManualReview } from "./comparisonHandoff";

type Candidate = {
  id: string;
  content: string;
  model?: string;
  fallbackReason?: MentorFallbackReason;
};

function modelLabel(candidate: Candidate, english: boolean) {
  if (candidate.fallbackReason || getMentorFallbackReason(candidate)) {
    return english ? "Rule-based guidance (not AI)" : "Підказка за правилами (не ШІ)";
  }
  return candidate.model
    ? (english ? "Server-reported model: " : "Модель за даними сервера: ") + candidate.model
    : (english ? "Model not recorded" : "Модель не збережено");
}

function ComparisonColumn({ candidate, english, side, criterionReady, review, onChange }: {
  candidate: Candidate;
  english: boolean;
  side: "A" | "B";
  criterionReady: boolean;
  review: ManualReview;
  onChange: (review: ManualReview) => void;
}) {
  const checklist = comparisonChecklist(english);
  return (
    <section className="min-w-0 space-y-2 rounded-lg border border-stone-200 bg-white p-3 text-xs">
      <h3 className="font-semibold text-stone-900">{side} · {modelLabel(candidate, english)}</h3>
      <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-stone-50 p-2 font-sans text-stone-800">{candidate.content}</pre>
      <fieldset disabled={!criterionReady} className="space-y-2 disabled:opacity-60">
        <legend className="font-semibold text-stone-700">{english ? "Manual verification checklist" : "Список ручної перевірки"}</legend>
        {checklist.map((item, index) => (
          <label key={index} className="flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 shrink-0" checked={Boolean(review.checked[index])}
              onChange={event => onChange({ ...review, checked: review.checked.map((value, i) => i === index ? event.target.checked : value) })} />
            <span>{item}</span>
          </label>
        ))}
        <label className="block">
          <span className="font-semibold text-stone-700">{english ? "Evidence / uncertainty notes (local)" : "Нотатки про докази / невизначеність (локально)"}</span>
          <textarea rows={3} maxLength={1500} value={review.notes} onChange={event => onChange({ ...review, notes: event.target.value })}
            className="mt-1 w-full rounded border border-stone-300 p-2"
            placeholder={english ? "What was checked? Record the output, source, or remaining uncertainty." : "Що перевірено? Запиши результат, джерело або невизначеність."} />
        </label>
      </fieldset>
    </section>
  );
}

function ComparisonPair({ a, b, criterion, english }: { a: Candidate; b: Candidate; criterion: string; english: boolean }) {
  const blank = (): ManualReview => ({ checked: [false, false, false], notes: "" });
  const [firstReview, setFirstReview] = React.useState<ManualReview>(blank);
  const [secondReview, setSecondReview] = React.useState<ManualReview>(blank);
  const [decision, setDecision] = React.useState("");
  const [preview, setPreview] = React.useState<string | null>(null);
  const [copyStatus, setCopyStatus] = React.useState<"copied" | "error" | null>(null);
  const ready = Boolean(criterion.trim());
  const invalidatePreview = () => { setPreview(null); setCopyStatus(null); };
  const prepare = () => {
    if (!ready) return;
    setPreview(buildComparisonHandoff({
      criterion,
      first: { label: exportModelLabel(a.model, Boolean(a.fallbackReason || getMentorFallbackReason(a)), english), review: firstReview },
      second: { label: exportModelLabel(b.model, Boolean(b.fallbackReason || getMentorFallbackReason(b)), english), review: secondReview },
      decision,
      english,
    }));
    setCopyStatus(null);
  };
  const copy = async () => {
    if (!preview?.trim()) return;
    try {
      await navigator.clipboard.writeText(preview);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <ComparisonColumn candidate={a} side="A" english={english} criterionReady={ready} review={firstReview}
          onChange={review => { setFirstReview(review); invalidatePreview(); }} />
        <ComparisonColumn candidate={b} side="B" english={english} criterionReady={ready} review={secondReview}
          onChange={review => { setSecondReview(review); invalidatePreview(); }} />
      </div>
      <section className="space-y-2 rounded-lg border border-stone-200 bg-white p-3">
        <h3 className="font-semibold text-stone-900">{english ? "Private review handoff (optional)" : "Приватний підсумок перевірки (необов’язково)"}</h3>
        <label className="block">
          {english ? "Your decision and next verification step" : "Твоє рішення та наступний крок перевірки"}
          <textarea rows={3} maxLength={1500} value={decision} disabled={!ready}
            onChange={event => { setDecision(event.target.value); invalidatePreview(); }}
            className="mt-1 w-full rounded border border-stone-300 p-2"
            placeholder={english ? "What will you accept, reject or verify next, and why?" : "Що приймеш, відхилиш або перевіриш далі й чому?"} />
        </label>
        <button type="button" disabled={!ready} onClick={prepare}
          className="rounded border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-900 disabled:opacity-50">
          {english ? "Prepare editable handoff" : "Підготувати редагований підсумок"}
        </button>
        {preview !== null && <>
          <p className="text-stone-600">
            {english ? "No conversation text, task/code attachment, endpoint or credentials are included automatically. Review your own notes and remove secrets or personal data before copying. Editing the comparison resets this preview."
              : "Текст діалогу, вкладення задачі чи коду, адреси та облікові дані автоматично не додаються. Перевір власні нотатки й вилучи секрети чи персональні дані перед копіюванням. Редагування порівняння скидає цей перегляд."}
          </p>
          <label className="block font-semibold">
            {english ? "Editable private handoff" : "Редагований приватний підсумок"}
            <textarea rows={10} maxLength={12000} value={preview} onChange={event => { setPreview(event.target.value); setCopyStatus(null); }}
              className="mt-1 w-full rounded border border-stone-300 p-2 font-mono font-normal" />
          </label>
          <button type="button" disabled={!preview.trim()} onClick={() => void copy()}
            className="rounded border border-stone-300 px-3 py-1.5 font-semibold disabled:opacity-50">
            {english ? "Copy this text" : "Копіювати цей текст"}
          </button>
          {copyStatus && <p role="status">{copyStatus === "copied"
            ? (english ? "Copied to your clipboard, not shared." : "Скопійовано до буфера обміну, не поширено.")
            : (english ? "Clipboard unavailable. Select and copy the text manually." : "Буфер обміну недоступний. Виділи й скопіюй текст вручну.")}</p>}
        </>}
      </section>
    </div>
  );
}

export function MentorComparison({ messages, english }: { messages: Candidate[]; english: boolean }) {
  // Keep object identity so a history reload cannot silently replace a selected
  // answer with a different answer that happens to reuse the same history index.
  const [first, setFirst] = React.useState<Candidate | null>(null);
  const [second, setSecond] = React.useState<Candidate | null>(null);
  const [criterion, setCriterion] = React.useState("");
  const [criterionRevision, setCriterionRevision] = React.useState(0);
  const a = first && messages.includes(first) ? first : null;
  const b = second && messages.includes(second) ? second : null;
  const pairReady = Boolean(a && b && a !== b);

  return (
    <details className="mt-2 max-h-[45vh] shrink-0 overflow-auto rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700">
      <summary className="cursor-pointer font-semibold text-stone-800">
        {english ? "Compare two existing mentor answers" : "Порівняти дві наявні відповіді наставника"}
      </summary>
      <p className="mt-2">
        {english
          ? "Choose two answers already in this conversation. They may answer different questions; model IDs are reported by the server, not independently attested. This is a manual comparison, not a model ranking or verified mastery."
          : "Обери дві відповіді з цього діалогу. Вони можуть стосуватися різних запитань; ID моделей повідомляє сервер, їх незалежно не підтверджено. Це ручне порівняння, а не рейтинг моделей чи підтвердження майстерності."}
      </p>
      {messages.length < 2 ? (
        <p role="status" className="mt-2 font-semibold">{english ? "At least two existing responses are needed. No new request will be sent." : "Потрібні щонайменше дві наявні відповіді. Новий запит не буде надіслано."}</p>
      ) : (
        <>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {([{ side: "A", selected: a, other: b, setter: setFirst }, { side: "B", selected: b, other: a, setter: setSecond }] as const).map(({ side, selected, other, setter }) => (
              <label key={side} className="min-w-0 font-semibold">
                {english ? "Answer" : "Відповідь"} {side}
                <select className="mt-1 w-full rounded border border-stone-300 bg-white p-2 text-stone-800"
                  value={selected?.id ?? ""} onChange={event => setter(messages.find(message => message.id === event.target.value && message !== other) ?? null)}>
                  <option value="">{english ? "Select an answer" : "Обери відповідь"}</option>
                  {messages.map((message, index) => <option key={message.id} value={message.id} disabled={message === other}>
                    #{index + 1} · {modelLabel(message, english)}
                  </option>)}
                </select>
              </label>
            ))}
          </div>
          <label className="mt-2 block font-semibold">
            {english ? "Your acceptance criterion" : "Твій критерій приймання"}
            <textarea value={criterion} rows={2} maxLength={500}
              onChange={event => { setCriterion(event.target.value); setCriterionRevision(revision => revision + 1); }}
              className="mt-1 w-full rounded border border-stone-300 bg-white p-2 font-normal"
              placeholder={english ? "e.g. explain how the fix handles empty input, with a testable example" : "Напр., пояснити, як виправлення обробляє порожній ввід, із перевірним прикладом"} />
          </label>
          <p className="my-2 text-stone-600">
            {english ? "Checklists, notes and handoff are local to this view; changing either answer or the criterion resets them. Nothing is sent, stored, scored or verified by the app." : "Списки, нотатки й підсумок локальні для цього вигляду; зміна відповіді або критерію їх скидає. Застосунок нічого не надсилає, не зберігає, не оцінює й не підтверджує."}
          </p>
          {pairReady && a && b ? (
            <ComparisonPair key={JSON.stringify([a.id, b.id, criterionRevision])} a={a} b={b} criterion={criterion} english={english} />
          ) : <p role="status">{english ? "Select two different answers to compare." : "Обери дві різні відповіді для порівняння."}</p>}
        </>
      )}
    </details>
  );
}
