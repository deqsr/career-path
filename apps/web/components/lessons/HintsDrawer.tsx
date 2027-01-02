"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { Lightbulb, Zap, Code2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StepMicroTaskHint } from "@/lib/types";

interface HintsDrawerProps {
  hints: StepMicroTaskHint[];
  revealedLevels: number[];
  isOpen: boolean;
  onToggle: () => void;
  onRevealNext: () => void;
}

function HintsDrawerComponent({
  hints,
  revealedLevels,
  isOpen,
  onToggle,
  onRevealNext,
}: HintsDrawerProps) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  if (!hints || hints.length === 0) return null;

  const totalHints = hints.length;
  const revealedCount = revealedLevels.length;
  const hasMoreHints = revealedCount < totalHints;

  return (
    <div className="border border-amber-200/80 rounded-2xl bg-amber-50/40 overflow-hidden shadow-xs">
      <button
        onClick={onToggle}
        className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-amber-100/50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-amber-900">
              {tr("Ступеневі підказки до задачі", "Progressive exercise hints")}
            </div>
            <div className="text-xs text-amber-700">
              {revealedCount === 0
                ? tr("Натисніть, щоб отримати концептуальну або кодову підказку", "Open a conceptual or code hint")
                : tr(`Відкрито ${revealedCount} з ${totalHints} підказок`, `${revealedCount} of ${totalHints} hints revealed`)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">
            {revealedCount}/{totalHints}
          </span>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-amber-700" />
          ) : (
            <ChevronDown className="w-4 h-4 text-amber-700" />
          )}
        </div>
      </button>

      {isOpen && (
        <div className="p-5 pt-2 border-t border-amber-200/60 space-y-4">
          <div className="space-y-3">
            {hints
              .filter((h) => revealedLevels.includes(h.level))
              .map((hint) => (
                <div
                  key={hint.level}
                  className="p-4 bg-white rounded-xl border border-amber-200 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                      {hint.type === "code" ? (
                        <Code2 className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 text-amber-600" />
                      )}
                      {hint.title ? <span lang="uk">{hint.title}</span> : tr(`Підказка ${hint.level}`, `Hint ${hint.level}`)}
                    </span>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-stone-100 text-stone-600">
                      {hint.type === "code" ? tr("Кодовий зразок", "Code example") : tr("Концепція", "Concept")}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm text-stone-800 leading-relaxed font-normal">
                    {hint.type === "code" ? (
                      <pre className="p-3 bg-stone-900 text-stone-100 rounded-lg text-xs font-mono overflow-x-auto">
                        <code>{hint.content}</code>
                      </pre>
                    ) : (
                      <p lang="uk">{hint.content}</p>
                    )}
                  </div>
                </div>
              ))}
          </div>

          {hasMoreHints && (
            <div className="pt-2 flex justify-end">
              <Button
                variant="secondary"
                size="sm"
                onClick={onRevealNext}
                className="text-xs bg-amber-100 hover:bg-amber-200 border-amber-300 text-amber-900"
              >
                <Lightbulb className="w-3.5 h-3.5 mr-1.5" />
                {tr(`Відкрити наступну підказку (Рівень ${revealedCount + 1})`, `Reveal next hint (level ${revealedCount + 1})`)}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const HintsDrawer = React.memo(HintsDrawerComponent);
