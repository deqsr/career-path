"use client";

import Link from "next/link";
import { ArrowRight, ClipboardCheck, Bug, SlidersHorizontal, BrainCircuit } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useMentorStore } from "@/lib/store";

const copy = {
  uk: {
    title: "Що хочеш зробити зараз?",
    intro: "Обери ціль. Це доступні робочі процеси, а не персональний прогноз навичок.",
    startTitle: "Почни з одного навчального інциденту",
    startEmpty: "Панель показує, що завдань курсу ще не завершено. Почни з готового прикладу: обери гіпотезу та перевір її експериментом. Це не оцінка твоїх знань.",
    startUnknown: "Дані про практику ще не підтверджено. Замість припущень про твої знання пропонуємо готовий навчальний інцидент.",
    suggested: "Рекомендований початок",
    noProvider: "Без AI-провайдера",
    modelRequired: "Потрібен ключ і підключення",
    explicitModel: "Запит до провайдера лише після явного запуску",
    independent: "За наявності завдань · AI необов’язковий",
    noKey: "У цій вкладці немає ключа моделі. Майстерня й лабораторія працюють без AI-провайдера; додай ключ лише якщо хочеш протестувати модель.",
    keyPresent: "Ключ моделі є в цій вкладці, але підключення тут не перевірено. Для порівняння моделей відкрий налаштування й запусти тест вручну.",
    offline: "Браузер повідомляє про відсутність з’єднання. Приклади не потребують AI-провайдера; тести моделей призупинено.",
    tryIncident: "Спробувати інцидент",
    setupModel: "Налаштувати моделі",
    workbench: "Сформулювати задачу для AI",
    workbenchText: "Майстерня: сформулюй вимогу, запит і незалежний список перевірок.",
    debug: "Знайти причину бага",
    debugText: "Три навчальні інциденти: обери причину, перевір експеримент, поясни спостереження.",
    model: "Порівняти AI-моделі",
    modelText: "Налаштування: перевір обрані моделі на одному синтетичному прикладі, а не за загальним рейтингом.",
    gap: "Перевірити прогалину в знаннях",
    gapText: "Повторення: незалежна практика та доступні нові приклади на основі доказів.",
    action: "Відкрити",
    next: "Уже маєш зміни від AI?",
    review: "Перевірити твердження й докази",
    impact: "Простежити вплив змін",
    coordinate: "Розподілити роботу між агентами",
  },
  en: {
    title: "What do you want to do now?",
    intro: "Choose your goal. These are available workflows, not a personalized skill prediction.",
    startTitle: "Start with one practice incident",
    startEmpty: "The dashboard reports no completed course tasks. Try a prepared example: choose a hypothesis and test it with an experiment. This is not an assessment of your skills.",
    startUnknown: "Practice data is not confirmed yet. Rather than guess your skills, start with a prepared practice incident.",
    suggested: "Suggested starting point",
    noProvider: "No AI provider needed",
    modelRequired: "Requires a key and connection",
    explicitModel: "Provider request only after an explicit test",
    independent: "When practice is available · AI optional",
    noKey: "No model key is present in this tab. Workbench and the debugging lab need no AI provider; add a key only if you choose to test a model.",
    keyPresent: "A model key is present in this tab, but this page has not verified the connection. Open Settings and explicitly run a test to compare models.",
    offline: "Your browser reports no connection. Examples need no AI provider; model tests are paused.",
    tryIncident: "Try an incident",
    setupModel: "Set up models",
    workbench: "Define a task for AI",
    workbenchText: "Workbench: write a requirement, prompts and an independent verification checklist.",
    debug: "Find the cause of a bug",
    debugText: "Three practice incidents: choose a cause, test an experiment and explain what you observe.",
    model: "Compare AI models",
    modelText: "Settings: compare your selected models on one synthetic case, not an overall ranking.",
    gap: "Investigate a knowledge gap",
    gapText: "Reviews: independent practice and fresh examples when supported by evidence.",
    action: "Open",
    next: "Already have changes from AI?",
    review: "Review claims and evidence",
    impact: "Trace change impact",
    coordinate: "Coordinate multiple agents",
  },
} as const;

export function AiToolkit({ practice, offline }: {
  practice: "unconfirmed" | "start" | "recorded";
  offline: boolean;
}) {
  const { locale } = useTranslation();
  const t = copy[locale];
  // Only read the presence of a tab-local key. Never display or persist its
  // value, and do not infer that the provider is connected or tested.
  const hasKey = useMentorStore(state => Boolean(state.apiKey.trim()));
  const suggestStart = practice !== "recorded";
  const workbench = { href: "/ai-workbench", name: t.workbench, description: t.workbenchText, availability: t.noProvider, icon: ClipboardCheck, action: t.action, suggested: false };
  const debug = { href: "/debugging-lab", name: t.debug, description: t.debugText, availability: t.noProvider, icon: Bug, action: suggestStart ? t.tryIncident : t.action, suggested: suggestStart };
  const model = { href: "/settings#model-benchmark-title", name: t.model, description: t.modelText, availability: hasKey ? t.explicitModel : t.modelRequired, icon: SlidersHorizontal, action: hasKey ? t.action : t.setupModel, suggested: false };
  const gap = { href: "/reviews", name: t.gap, description: t.gapText, availability: t.independent, icon: BrainCircuit, action: t.action, suggested: false };
  const tools = suggestStart ? [debug, workbench, model, gap] : [workbench, debug, model, gap];

  return (
    <section aria-labelledby="ai-toolkit-title" className="min-w-0 space-y-3">
      <h2 id="ai-toolkit-title" className="text-2xl font-semibold text-text-primary">{t.title}</h2>
      <p className="text-sm text-text-secondary">{t.intro}</p>
      {suggestStart && <div className="rounded-md border-l-4 border-primary bg-primary-soft p-3 text-sm text-primary-ink" role="status">
        <p className="font-semibold">{t.startTitle}</p>
        <p className="mt-1 leading-relaxed">{practice === "start" ? t.startEmpty : t.startUnknown}</p>
      </div>}
      <p className="text-xs leading-relaxed text-text-secondary">
        {offline ? t.offline : hasKey ? t.keyPresent : t.noKey}
      </p>
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface-raised">
        {tools.map((tool) => (
          <Link key={tool.href} href={tool.href} className="group flex min-h-11 min-w-0 flex-wrap items-center gap-3 p-3 sm:p-4 hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-focus">
            <tool.icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <h3 className="text-sm font-semibold text-text-primary">{tool.name}</h3>
                {tool.suggested && <span className="text-xs font-medium text-primary-ink">{t.suggested}</span>}
              </div>
              <p className="mt-1 text-sm text-text-secondary">{tool.description}</p>
              <p className="mt-1 text-xs text-text-secondary">{tool.availability}</p>
            </div>
            <span className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary-ink">{tool.action}<ArrowRight aria-hidden="true" className="size-4 shrink-0" /></span>
          </Link>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-200 pt-3 text-sm">
        <p className="font-semibold text-stone-800">{t.next}</p>
        {([{ href: "/review-readiness", label: t.review }, { href: "/change-impact", label: t.impact }, { href: "/agent-plan", label: t.coordinate }]).map(link => <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-600">{link.label}</Link>)}
      </div>
    </section>
  );
}
