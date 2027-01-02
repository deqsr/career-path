"use client";

import * as React from "react";
import { getMentorFallbackReason, type MentorFallbackReason } from "./fallback";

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

function ComparisonColumn({ candidate, english, side, criterionReady }: {
  candidate: Candidate;
  english: boolean;
  side: "A" | "B";
  criterionReady: boolean;
}) {
  const checklist = english
    ? ["Checked the stated acceptance criterion against observed evidence", "Checked behavioral claims against a test, source, or trace", "Recorded unverified assumptions or edge cases"]
    : ["Перевірено заданий критерій приймання за спостережуваними доказами", "Твердження про поведінку перевірено тестом, джерелом або трасуванням", "Записано неперевірені припущення чи граничні випадки"];
  return (
    <section className="min-w-0 space-y-2 rounded-lg border border-stone-200 bg-white p-3 text-xs">
      <h3 className="font-semibold text-stone-900">{side} · {modelLabel(candidate, english)}</h3>
      <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-stone-50 p-2 font-sans text-stone-800">{candidate.content}</pre>
      <fieldset disabled={!criterionReady} className="space-y-2 disabled:opacity-60">
        <legend className="font-semibold text-stone-700">{english ? "Manual verification checklist" : "Список ручної перевірки"}</legend>
        {checklist.map((item, index) => (
          <label key={index} className="flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 shrink-0" />
            <span>{item}</span>
          </label>
        ))}
        <label className="block">
          <span className="font-semibold text-stone-700">{english ? "Evidence / uncertainty notes (local)" : "Нотатки про докази / невизначеність (локально)"}</span>
          <textarea rows={3} maxLength={1500} className="mt-1 w-full rounded border border-stone-300 p-2"
            placeholder={english ? "What was checked? Record the output, source, or remaining uncertainty." : "Що перевірено? Запиши результат, джерело або невизначеність."} />
        </label>
      </fieldset>
    </section>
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
  const criterionReady = Boolean(criterion.trim());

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
            {english ? "Checklists and notes are local to this view; changing the criterion resets them. Nothing is sent, saved, scored or verified by the app." : "Списки й нотатки локальні для цього вигляду; зміна критерію їх скидає. Застосунок нічого не надсилає, не зберігає, не оцінює й не підтверджує."}
          </p>
          {pairReady && a && b ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <ComparisonColumn key={`a-${a.id}-${criterionRevision}`} candidate={a} side="A" english={english} criterionReady={criterionReady} />
              <ComparisonColumn key={`b-${b.id}-${criterionRevision}`} candidate={b} side="B" english={english} criterionReady={criterionReady} />
            </div>
          ) : <p role="status">{english ? "Select two different answers to compare." : "Обери дві різні відповіді для порівняння."}</p>}
        </>
      )}
    </details>
  );
}
