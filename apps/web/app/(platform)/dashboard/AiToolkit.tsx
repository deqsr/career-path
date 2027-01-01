"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "@/lib/i18n";

const copy = {
  uk: {
    title: "Практика розробки з AI",
    intro: "Робота з реальними задачами: формулюй, перевіряй гіпотези та контролюй зміни. Без балів за самоперевірку.",
    workbench: "Майстерня AI-розробника",
    workbenchText: "З ідеї або бага — у чітку задачу, запити для AI та список перевірок.",
    debug: "Лабораторія налагодження",
    debugText: "Три навчальні інциденти: обери причину, перевір експеримент, поясни спостереження.",
    action: "Почати практику",
  },
  en: {
    title: "Practise AI-assisted development",
    intro: "Turn problems into concrete tasks, test hypotheses and verify changes. Self-checks do not award mastery.",
    workbench: "AI development workbench",
    workbenchText: "Make a focused brief, AI prompts and a verification checklist for a feature or bug.",
    debug: "Debugging lab",
    debugText: "Three practice incidents: choose a cause, test an experiment and explain what you observe.",
    action: "Start practice (Ukrainian)",
  },
} as const;

export function AiToolkit() {
  const { locale } = useTranslation();
  const t = copy[locale];
  const tools = [
    { href: "/ai-workbench", name: t.workbench, description: t.workbenchText },
    { href: "/debugging-lab", name: t.debug, description: t.debugText },
  ] as const;

  return (
    <section aria-labelledby="ai-toolkit-title" className="rounded-2xl border border-stone-200 bg-stone-50/50 p-5 sm:p-6">
      <h2 id="ai-toolkit-title" className="text-xl font-bold text-stone-900">{t.title}</h2>
      <p className="mt-1 text-sm text-stone-600">{t.intro}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {tools.map((tool) => (
          <Link key={tool.href} href={tool.href} className="group flex min-h-28 flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 transition-colors hover:border-indigo-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
            <div>
              <h3 className="font-bold text-stone-900">{tool.name}</h3>
              <p className="mt-1 text-sm text-stone-600">{tool.description}</p>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700">{t.action}<ArrowRight aria-hidden="true" className="h-4 w-4" /></span>
          </Link>
        ))}
      </div>
    </section>
  );
}
