import type { Locale } from "@/lib/i18n/messages";

export const mentorWorkflows = {
  debug: {
    uk: {
      label: "Розібрати помилку",
      instruction: "Допоможи знайти причину. Відокрем факти з повідомлення про помилку від припущень. Запропонуй одну перевірку, яка розрізнить імовірні причини, і поясни, що означатиме її результат. Не переписуй код за мене.",
      hint: "Що мало статися? Що сталося? Додай текст помилки та опиши, що вже перевірив.",
    },
    en: {
      label: "Debug an error",
      instruction: "Help me find the cause. Separate facts in the error from assumptions. Give me one check that distinguishes the likely causes and explain what its result would mean. Don't rewrite my code for me.",
      hint: "What did you expect? What happened? Include the error and what you've tried.",
    },
  },
  review: {
    uk: {
      label: "Перевірити код від ШІ",
      instruction: "Перевір, чи виконує цей код мою вимогу. Знайди одне важливе припущення, яке може бути хибним, і наведи конкретний вхід та очікуваний результат для його перевірки. Не стверджуй, що запускав код.",
      hint: "Опиши вимогу й додай фрагмент коду. У чому сумніваєшся?",
    },
    en: {
      label: "Review AI-written code",
      instruction: "Check this code against my requirement. Identify one consequential assumption that might be wrong, and give me a concrete input and expected result to check it. Don't claim you ran the code.",
      hint: "Describe the requirement and add the snippet. What are you unsure about?",
    },
  },
  plan: {
    uk: {
      label: "Спланувати зміну",
      instruction: "Розбий зміну на щонайбільше три невеликі кроки. Назви перший крок, який я можу виконати зараз, і видимий результат, за яким перевірю його. Якщо бракує контексту, постав одне уточнювальне запитання.",
      hint: "Що вже працює, що хочеш змінити і які є обмеження?",
    },
    en: {
      label: "Plan a change",
      instruction: "Break the change into at most three small steps. Name the first action I can take now and an observable result to check. If critical context is missing, ask one clarifying question.",
      hint: "What works today, what should change, and what constraints matter?",
    },
  },
} as const;

export type MentorWorkflowId = keyof typeof mentorWorkflows;
const workflowIds = Object.keys(mentorWorkflows) as MentorWorkflowId[];

export function MentorWorkflowPicker({
  locale, selected, onSelect, instruction, onEdit,
}: {
  locale: Locale;
  selected: MentorWorkflowId | null;
  onSelect: (id: MentorWorkflowId | null) => void;
  instruction: string;
  onEdit: (text: string) => void;
}) {
  const english = locale === "en";
  return (
    <div className="space-y-2 py-2">
      <div role="group" aria-label={english ? "Mentor workflows" : "Сценарії наставника"} className="flex flex-wrap items-center gap-2">
        {workflowIds.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={selected === id}
            onClick={() => onSelect(selected === id ? null : id)}
            className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-100 aria-pressed:border-indigo-400 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-800"
          >
            {mentorWorkflows[id][locale].label}
          </button>
        ))}
      </div>
      {selected && (
        <label className="block space-y-1 text-xs text-stone-600">
          <span>{english ? "Editable instruction · sent with your context" : "Інструкція для наставника · можна змінити перед надсиланням"}</span>
          <textarea
            value={instruction}
            onChange={(event) => onEdit(event.target.value)}
            rows={2}
            className="block w-full resize-y rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 focus:border-indigo-500"
          />
        </label>
      )}
    </div>
  );
}
