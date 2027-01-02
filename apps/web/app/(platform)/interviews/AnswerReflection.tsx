"use client";

import * as React from "react";
import { isCurrentAuthSession } from "@/lib/store";

const CRITERIA = [
  {
    id: "concept",
    en: "I explained the concept in my own words.",
    uk: "Я пояснив концепцію власними словами.",
    nextEn: "Start with a direct one-sentence answer, then explain why.",
    nextUk: "Почніть з прямої відповіді одним реченням, а потім поясніть чому.",
  },
  {
    id: "example",
    en: "I used a concrete example, not just a definition.",
    uk: "Я навів конкретний приклад, а не лише визначення.",
    nextEn: "Add a small scenario and walk through its result.",
    nextUk: "Додайте невеликий сценарій і поясніть його результат.",
  },
  {
    id: "tradeoff",
    en: "I explained a tradeoff or why I would choose this approach.",
    uk: "Я пояснив компроміс або чому обрав би саме цей підхід.",
    nextEn: "Name an alternative and when it would be a better fit.",
    nextUk: "Назвіть альтернативу й умови, за яких вона краща.",
  },
  {
    id: "edge",
    en: "I named an edge case, limitation or possible failure.",
    uk: "Я назвав граничний випадок, обмеження чи можливий збій.",
    nextEn: "Describe one situation where the approach needs extra care.",
    nextUk: "Опишіть ситуацію, у якій підхід потребує особливої уваги.",
  },
  {
    id: "check",
    en: "I explained how I would check whether my solution works.",
    uk: "Я пояснив, як перевірив би працездатність рішення.",
    nextEn: "Name a test, measurement or expected observation.",
    nextUk: "Назвіть тест, вимірювання або очікуване спостереження.",
  },
] as const;

type Criterion = typeof CRITERIA[number]["id"];

export function AnswerReflection({ epoch, locale, headingId }: {
  epoch: number;
  locale: "en" | "uk";
  headingId: string;
}) {
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [marked, setMarked] = React.useState<Criterion[]>([]);
  const [focus, setFocus] = React.useState<Criterion | "">("");
  const next = CRITERIA.find(item => item.id === focus);

  return (
    <section className="min-w-0 space-y-3 border-t border-border pt-4" aria-labelledby={headingId}>
      <h4 id={headingId} tabIndex={-1} className="text-base font-semibold tracking-tight text-text-primary focus-visible:ring-2 focus-visible:ring-primary-focus">
        {tr("Самоперевірка структури відповіді", "Review your answer structure")}
      </h4>
      <p className="text-[13px] leading-relaxed text-text-secondary">{tr(
        "Перевірте, що ви сказали або записали, бажано до відкриття еталона. Позначте лише те, що пояснили самостійно. Це особисті нотатки, а не оцінка правильності чи майстерності; вони не надсилаються і не зберігаються.",
        "Reflect on what you said aloud or wrote, preferably before revealing the reference. Mark only what you explained yourself. These are personal notes, not correctness or mastery scores; they are never submitted or saved.",
      )}</p>
      <fieldset className="min-w-0 divide-y divide-border">
        <legend className="sr-only">{tr("Що я пояснив?", "What did I explain?")}</legend>
        {CRITERIA.map(item => (
          <label key={item.id} className="flex min-h-11 min-w-0 items-start gap-2 py-2 text-sm text-text-primary">
            <input type="checkbox" checked={marked.includes(item.id)} className="mt-0.5 size-5 shrink-0 accent-primary"
              onChange={e => {
                if (!isCurrentAuthSession(epoch)) return;
                const checked = e.target.checked;
                setMarked(prev => checked ? Array.from(new Set([...prev, item.id])) : prev.filter(id => id !== item.id));
              }} />
            <span className="min-w-0 break-words">{locale === "en" ? item.en : item.uk}</span>
          </label>
        ))}
      </fieldset>
      <label className="block space-y-1 text-sm font-medium text-text-primary">
        <span>{tr("Оберіть один напрям для наступної спроби (необов’язково)", "Choose one focus for your next attempt (optional)")}</span>
        <select value={focus} className="block min-h-11 w-full min-w-0 rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary-focus"
          onChange={e => {
            if (!isCurrentAuthSession(epoch)) return;
            const value = e.target.value;
            if (value === "" || CRITERIA.some(item => item.id === value)) setFocus(value as Criterion | "");
          }}>
          <option value="">{tr("Не обрано", "Not selected")}</option>
          {CRITERIA.map(item => <option key={item.id} value={item.id}>{locale === "en" ? item.en : item.uk}</option>)}
        </select>
      </label>
      {next && <p role="status" className="rounded-md border-l-2 border-primary bg-primary-soft p-3 text-sm text-primary-ink">{locale === "en" ? next.nextEn : next.nextUk}</p>}
      <button type="button" className="min-h-11 text-[13px] font-medium text-text-secondary underline focus-visible:ring-2 focus-visible:ring-primary-focus"
        onClick={() => { if (isCurrentAuthSession(epoch)) { setMarked([]); setFocus(""); } }}
        disabled={!marked.length && !focus}>
        {tr("Очистити самоперевірку", "Clear self-review")}
      </button>
    </section>
  );
}
