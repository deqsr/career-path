"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { CheckCircle2, Lock, AlertCircle } from "lucide-react";
import { LessonStep } from "@/lib/types";

interface StepTabsProps {
  steps: LessonStep[];
  contentLocale: "uk" | "en";
  currentStep: number;
  completedSteps: number[];
  partiallyCompletedSteps: number[];
  isStepLocked: (idx: number) => boolean;
  onSelectStep: (idx: number) => void;
}

function StepTabsComponent({
  steps,
  contentLocale,
  currentStep,
  completedSteps,
  partiallyCompletedSteps,
  isStepLocked,
  onSelectStep,
}: StepTabsProps) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  return (
    <div role="navigation" aria-label={tr("Кроки уроку", "Lesson steps")} className="flex min-w-0 max-w-full flex-wrap gap-2 pb-2">
      {steps.map((step, idx) => {
        const isCurrent = currentStep === idx;
        const isCompleted = completedSteps.includes(idx);
        const isPartial = partiallyCompletedSteps.includes(idx);
        const locked = isStepLocked(idx);

        let buttonClasses =
          "min-h-11 min-w-0 max-w-full px-3 py-2.5 rounded-xl font-medium text-xs sm:text-sm text-left transition-all flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 ";

        if (isCurrent) {
          buttonClasses +=
            "bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-600 ring-offset-2 ";
        } else if (isCompleted) {
          buttonClasses +=
            "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 ";
        } else if (isPartial) {
          buttonClasses +=
            "bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 ";
        } else if (locked) {
          buttonClasses +=
            "bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed opacity-75 ";
        } else {
          buttonClasses +=
            "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50 ";
        }

        return (
          <button
            key={step.id || idx}
            type="button"
            aria-current={isCurrent ? "step" : undefined}
            disabled={locked}
            onClick={() => onSelectStep(idx)}
            title={
              locked
                ? tr("Цей крок заблоковано. Спочатку повністю завершіть попередній крок (прочитайте теорію та виконайте мікрозадачу).", "This step is locked. Complete the previous theory and exercise first.")
                : isPartial
                ? tr("Теорію прочитано, але мікрозадачу ще не виконано.", "Theory read; exercise not complete.")
                : isCompleted
                ? tr("Крок успішно завершено!", "Step completed!")
                : undefined
            }
            className={buttonClasses}
          >
            <span className="font-semibold">{idx + 1}.</span>
            <span lang={contentLocale} className="min-w-0 [overflow-wrap:anywhere]">{step.title}</span>

            {/* Status Icons */}
            {isCompleted && (
              <CheckCircle2
                className={`w-3.5 h-3.5 flex-shrink-0 ${
                  isCurrent ? "text-white" : "text-emerald-600"
                }`}
              />
            )}

            {!isCompleted && isPartial && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 flex items-center gap-1 ${
                  isCurrent
                    ? "bg-amber-500 text-white"
                    : "bg-amber-200 text-amber-900"
                }`}
                title={tr("Частково пройдено (потрібно вирішити мікрозадачу)", "Partially complete (exercise remaining)")}
              >
                <AlertCircle className="w-2.5 h-2.5" />
                <span className="sr-only">{tr("Теорію опрацьовано, вправа очікує.", "Theory reviewed, exercise pending.")}</span>50%
              </span>
            )}

            {locked && (
              <Lock className="w-3.5 h-3.5 text-stone-400 flex-shrink-0 ml-0.5" />
            )}
          </button>
        );
      })}
    </div>
  );
}

export const StepTabs = React.memo(StepTabsComponent);
