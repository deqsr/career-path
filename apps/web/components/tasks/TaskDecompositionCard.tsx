"use client";

import { createClientId } from "@/lib/ids";
import * as React from "react";
import {
  Lightbulb,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ArrowDownToLine,
  Layers,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

interface TaskDecompositionCardProps {
  taskId: string;
  decompositionSteps?: string[];
}

export const TaskDecompositionCard: React.FC<TaskDecompositionCardProps> = ({
  taskId,
  decompositionSteps = [],
}) => {
  const [revealedCount, setRevealedCount] = React.useState<number>(0);
  // HIDDEN BY DEFAULT per user requirement: "эти подсказки не должны сразу отображаться, только если юзер захочет посмотреть"
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [copiedStepIdx, setCopiedStepIdx] = React.useState<number | null>(null);

  // Load revealed count from localStorage
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(`cp_task_revealed_steps_${taskId}`);
      if (saved) {
        setRevealedCount(Number(saved) || 0);
      } else {
        setRevealedCount(0);
      }
    } catch {}
  }, [taskId]);

  const handleRevealNext = () => {
    if (revealedCount < decompositionSteps.length) {
      const nextCount = revealedCount + 1;
      setRevealedCount(nextCount);
      try {
        localStorage.setItem(`cp_task_revealed_steps_${taskId}`, String(nextCount));
      } catch {}
    }
  };

  const handleCopyToUserTasks = (stepText: string, idx: number) => {
    try {
      const saved = localStorage.getItem(`cp_task_user_criteria_${taskId}`);
      let currentTasks = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(currentTasks)) currentTasks = [];

      // Check if already in tasks
      if (currentTasks.some((t: any) => t.text?.trim() === stepText.trim())) {
        setCopiedStepIdx(idx);
        setTimeout(() => setCopiedStepIdx(null), 1500);
        return;
      }

      // Fill an empty slot if available
      const emptyIdx = currentTasks.findIndex((t: any) => !t.text?.trim());
      if (emptyIdx !== -1) {
        currentTasks[emptyIdx] = { ...currentTasks[emptyIdx], text: stepText.trim() };
      } else {
        currentTasks.push({
          id: createClientId(),
          text: stepText.trim(),
          completed: false,
        });
      }

      localStorage.setItem(`cp_task_user_criteria_${taskId}`, JSON.stringify(currentTasks));
      // Notify StudentCriteriaManager to reload live
      window.dispatchEvent(new Event("task-user-criteria-updated"));
      setCopiedStepIdx(idx);
      setTimeout(() => setCopiedStepIdx(null), 1500);
    } catch {}
  };

  const totalSteps = decompositionSteps.length;
  if (totalSteps === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden transition-all">
      {/* Header bar - Clickable to expand/collapse */}
      <div
        onClick={() => setIsExpanded((prev) => !prev)}
        className="bg-gradient-to-r from-amber-50/70 via-orange-50/30 to-white px-5 py-3.5 border-b border-stone-200/70 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-amber-50/90 transition-colors select-none"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-700 flex items-center justify-center shrink-0 border border-amber-300/40">
            <Lightbulb className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-stone-900">
                Підказки до алгоритму (без коду)
              </h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100/80 text-amber-900 border border-amber-200/80">
                {revealedCount > 0
                  ? `Відкрито ${revealedCount} з ${totalSteps}`
                  : "Приховано за замовчуванням"}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Покрокова логіка дій без готового коду. Відкривайте, тільки якщо застрягли з алгоритмом
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded((prev) => !prev);
            }}
            className="text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 h-7 px-2.5 shadow-2xs"
          >
            {isExpanded ? (
              <>
                <EyeOff className="w-3.5 h-3.5 mr-1 text-amber-700" />
                <span>Сховати підказки</span>
                <ChevronUp className="w-3.5 h-3.5 ml-1 text-stone-400" />
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 mr-1 text-amber-700" />
                <span>Показати підказки</span>
                <ChevronDown className="w-3.5 h-3.5 ml-1 text-stone-400" />
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Expanded Content - Progressive 1-Click = 1-Step */}
      {isExpanded && (
        <div className="p-4 sm:p-5 space-y-4 animate-in fade-in duration-200">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-1 border-b border-stone-100">
            <p className="text-xs text-stone-600">
              Кожен клік відкриває рівно <strong>один наступний крок</strong> алгоритму, щоб не спойлерити весь розв&apos;язок.
            </p>

            {revealedCount < totalSteps ? (
              <Button
                type="button"
                size="sm"
                onClick={handleRevealNext}
                className="bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs h-7 px-3 shadow-2xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                <span>
                  {revealedCount === 0
                    ? `Відкрити крок 1 з ${totalSteps}`
                    : `Відкрити наступний крок (${revealedCount + 1}/${totalSteps})`}
                </span>
              </Button>
            ) : (
              <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Всі кроки алгоритму відкрито
              </span>
            )}
          </div>

          {revealedCount === 0 ? (
            <div className="p-4 bg-amber-50/40 rounded-xl border border-dashed border-amber-200 text-xs text-stone-600 leading-relaxed text-center space-y-2">
              <p className="font-semibold text-stone-800">
                Підказки зараз приховані
              </p>
              <p className="text-[11px] text-stone-500 max-w-md mx-auto">
                Спробуйте спершу побудувати алгоритм самостійно у блоці вище. Якщо відчуваєте глухий кут — натисніть «Відкрити крок 1 з {totalSteps}».
              </p>
              <div className="pt-1">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleRevealNext}
                  className="bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs h-7 px-3 shadow-2xs cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 mr-1" />
                  <span>Відкрити перший крок алгоритму</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {decompositionSteps.slice(0, revealedCount).map((stepText, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/80 text-xs text-stone-800 transition-all flex items-start justify-between gap-3 shadow-2xs"
                >
                  <div className="flex items-start gap-2.5 flex-1">
                    <span className="font-bold text-amber-900 bg-amber-100/90 px-1.5 py-0.5 rounded text-[10px] shrink-0 border border-amber-200 mt-0.5">
                      Крок {idx + 1}
                    </span>
                    <span className="leading-relaxed text-stone-800">{stepText}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyToUserTasks(stepText, idx)}
                    className="shrink-0 text-[11px] font-semibold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 hover:border-indigo-300 px-2 py-1 rounded-lg transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                    title="Скопіювати цей крок у ваш список підзадач"
                  >
                    <ArrowDownToLine className="w-3 h-3" />
                    <span>
                      {copiedStepIdx === idx ? "Додано ✓" : "+ У підзадачі"}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
