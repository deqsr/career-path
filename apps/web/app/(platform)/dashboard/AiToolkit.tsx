"use client";

import Link from "next/link";
import { ArrowRight, ClipboardCheck, Bug, SlidersHorizontal, BrainCircuit } from "lucide-react";
import { useTranslation } from "@/lib/i18n";

const copy = {
  uk: {
    title: "Що хочеш зробити зараз?",
    intro: "Обери ціль. Це доступні робочі процеси, а не персональний прогноз навичок.",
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

export function AiToolkit() {
  const { locale } = useTranslation();
  const t = copy[locale];
  const tools = [
    { href: "/ai-workbench", name: t.workbench, description: t.workbenchText, icon: ClipboardCheck },
    { href: "/debugging-lab", name: t.debug, description: t.debugText, icon: Bug },
    { href: "/settings#model-benchmark-title", name: t.model, description: t.modelText, icon: SlidersHorizontal },
    { href: "/reviews", name: t.gap, description: t.gapText, icon: BrainCircuit },
  ] as const;

  return (
    <section aria-labelledby="ai-toolkit-title" className="min-w-0 rounded-2xl border border-stone-200 bg-stone-50/50 p-4 sm:p-6">
      <h2 id="ai-toolkit-title" className="text-xl font-bold text-stone-900">{t.title}</h2>
      <p className="mt-1 text-sm text-stone-600">{t.intro}</p>
      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {tools.map((tool) => (
          <Link key={tool.href} href={tool.href} className="group flex min-h-28 min-w-0 flex-col justify-between gap-2 rounded-xl border border-stone-200 bg-white p-4 transition-colors hover:border-indigo-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <tool.icon aria-hidden="true" className="mb-2 size-5 text-indigo-700" />
              <h3 className="text-sm font-bold leading-tight text-stone-900">{tool.name}</h3>
              <p className="mt-1 text-sm text-stone-600">{tool.description}</p>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700">{t.action}<ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" /></span>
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
