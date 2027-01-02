"use client";

import { useTranslation } from "@/lib/i18n";

import { createClientId } from "@/lib/ids";
import * as React from "react";
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ListTodo,
  ArrowDownToLine,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

interface StudentCriteriaManagerProps {
  taskId: string;
  referenceCriteria: string[];
  readDraft: (kind: "criteria") => string | null;
  writeDraft: (kind: "criteria", value: string) => boolean;
}

export interface UserTaskItem {
  id: string;
  text: string;
  completed: boolean;
}

export const StudentCriteriaManager: React.FC<StudentCriteriaManagerProps> = ({
  taskId,
  referenceCriteria = [],
  readDraft, writeDraft,
}) => {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [userTasks, setUserTasks] = React.useState<UserTaskItem[]>([]);
  const [showReference, setShowReference] = React.useState(false);
  const [lastSaved, setLastSaved] = React.useState(false);
  const inputRefs = React.useRef<(HTMLInputElement | null)[]>([]);

  // Load from localStorage or initialize with empty slots
  React.useEffect(() => {
    const loadTasks = () => {
      try {
        const saved = readDraft("criteria");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setUserTasks(parsed);
            return;
          }
        }
      } catch {}

      // Default: 3 blank slots for user to write their decomposed tasks
      setUserTasks([
        { id: "1", text: "", completed: false },
        { id: "2", text: "", completed: false },
        { id: "3", text: "", completed: false },
      ]);
    };

    loadTasks();

    // Listen to custom window events if a step was copied from algorithm card
    const handleStorageUpdate = () => {
      loadTasks();
    };

    window.addEventListener("task-user-criteria-updated", handleStorageUpdate);
    return () => {
      window.removeEventListener("task-user-criteria-updated", handleStorageUpdate);
    };
  }, [taskId, readDraft]);

  const saveTasks = (tasks: UserTaskItem[]) => {
    setUserTasks(tasks);
    try {
      const persisted = writeDraft("criteria", JSON.stringify(tasks));
      setLastSaved(persisted);
      setTimeout(() => setLastSaved(false), 1500);
      window.dispatchEvent(new Event("task-user-criteria-updated"));
    } catch {}
  };

  const handleTextChange = (id: string, newText: string) => {
    const updated = userTasks.map((t) => (t.id === id ? { ...t, text: newText } : t));
    saveTasks(updated);
  };

  const handleToggleComplete = (id: string) => {
    const updated = userTasks.map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    saveTasks(updated);
  };

  const handleDelete = (id: string) => {
    const updated = userTasks.filter((t) => t.id !== id);
    saveTasks(updated.length > 0 ? updated : [{ id: createClientId(), text: "", completed: false }]);
  };

  const handleAddSlot = () => {
    const newSlot: UserTaskItem = {
      id: createClientId(),
      text: "",
      completed: false,
    };
    const nextList = [...userTasks, newSlot];
    saveTasks(nextList);
    // Focus the newly added slot after render
    setTimeout(() => {
      inputRefs.current[nextList.length - 1]?.focus();
    }, 50);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Enter") {
      e.preventDefault();
      // If on the last item and it has text, add a new slot
      if (index === userTasks.length - 1) {
        handleAddSlot();
      } else {
        // Focus next input
        inputRefs.current[index + 1]?.focus();
      }
    }
  };

  const handleCopyReferenceItem = (critText: string) => {
    const exists = userTasks.some((t) => t.text.trim() === critText.trim());
    if (exists) return;

    // If there is an empty slot, fill it
    const emptyIdx = userTasks.findIndex((t) => !t.text.trim());
    if (emptyIdx !== -1) {
      const updated = [...userTasks];
      updated[emptyIdx] = { ...updated[emptyIdx], text: critText.trim() };
      saveTasks(updated);
    } else {
      const newSlot: UserTaskItem = {
        id: createClientId(),
        text: critText.trim(),
        completed: false,
      };
      saveTasks([...userTasks, newSlot]);
    }
  };

  const filledTasks = userTasks.filter((t) => t.text.trim().length > 0);
  const completedCount = filledTasks.filter((t) => t.completed).length;
  const progressPercent =
    filledTasks.length > 0 ? Math.round((completedCount / filledTasks.length) * 100) : 0;

  return (
    <div className="bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden transition-all">
      {/* Header bar */}
      <div className="bg-gradient-to-r from-stone-50 via-indigo-50/30 to-white px-5 py-4 border-b border-stone-200/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/10 text-indigo-700 flex items-center justify-center shrink-0 border border-indigo-200/60 shadow-2xs">
            <ListTodo className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-stone-900">
                {tr("Мої підзадачі (План виконання)", "My subtasks (implementation plan)")}
              </h3>
              {filledTasks.length > 0 && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all ${
                    completedCount === filledTasks.length
                      ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                      : "bg-indigo-50 text-indigo-700 border-indigo-200"
                  }`}
                >
                  {tr(`${completedCount}/${filledTasks.length} виконано`, `${completedCount}/${filledTasks.length} complete`)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-500 mt-0.5">
              {tr("Сформулюйте алгоритм дій по пунктах і відзначайте галочками при реалізації в коді", "Plan the algorithm step by step and check items as you implement them.")}
            </p>
          </div>
        </div>

        {/* Reference DoD Toggle Button */}
        {referenceCriteria.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowReference((prev) => !prev)}
            className="text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100/90 border border-amber-300/80 h-7 px-2.5 shadow-2xs transition-all"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-600" />
            <span>{showReference ? tr("Сховати еталонне ТЗ", "Hide reference requirements") : tr("Звірити з еталонним ТЗ", "Compare reference requirements")}</span>
            {showReference ? (
              <ChevronUp className="w-3.5 h-3.5 ml-1 text-stone-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 ml-1 text-stone-400" />
            )}
          </Button>
        )}
      </div>

      {/* Progress Bar (if user formulated tasks) */}
      {filledTasks.length > 0 && (
        <div className="w-full bg-stone-100 h-1 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              completedCount === filledTasks.length ? "bg-emerald-500" : "bg-indigo-500"
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      )}

      {/* Main checklist body */}
      <div className="p-4 sm:p-5 space-y-3">
        <div className="space-y-2">
          {userTasks.map((item, idx) => {
            const hasText = item.text.trim().length > 0;
            return (
              <div
                key={item.id}
                className={`p-2.5 rounded-xl border transition-all flex items-center gap-2.5 ${
                  item.completed
                    ? "bg-emerald-50/50 border-emerald-200/90 text-emerald-950"
                    : hasText
                    ? "bg-white border-stone-300/90 shadow-2xs hover:border-indigo-200"
                    : "bg-stone-50/60 border-dashed border-stone-300"
                }`}
              >
                {/* Completion Checkbox */}
                <button
                  type="button"
                  onClick={() => handleToggleComplete(item.id)}
                  disabled={!hasText}
                  className="shrink-0 text-stone-400 hover:text-emerald-600 disabled:opacity-30 cursor-pointer p-0.5 transition-colors"
                  title={
                    item.completed
                      ? tr("Позначити як невиконане", "Mark incomplete")
                      : tr("Позначити галочкою як виконане", "Mark complete")
                  }
                >
                  {item.completed ? (
                    <CheckSquare className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Square className="w-4 h-4 text-stone-400" />
                  )}
                </button>

                {/* Step number badge */}
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0 select-none ${
                    item.completed
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-stone-200/70 text-stone-600"
                  }`}
                >
                  {idx + 1}.
                </span>

                {/* Subtask Text Input */}
                <div className="flex-1 min-w-0">
                  <input
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    value={item.text}
                    onChange={(e) => handleTextChange(item.id, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, idx)}
                    placeholder={tr(`Підзадача ${idx + 1}: наприклад, «Очистити вхідні дані від пробілів та привести до нижнього регістру»...`, `Subtask ${idx + 1}: e.g. trim and lowercase input...`)}
                    className={`w-full text-xs bg-transparent border-none focus:outline-none focus:ring-0 p-0 leading-relaxed font-normal ${
                      item.completed
                        ? "line-through text-stone-400"
                        : "text-stone-800 placeholder:text-stone-400"
                    }`}
                  />
                </div>

                {/* Delete button */}
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="text-stone-300 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                  title={tr("Видалити цю підзадачу", "Delete this subtask")}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Action bar below items */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={handleAddSlot}
            className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-indigo-50 border border-transparent hover:border-indigo-100 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-indigo-600" />
            <span>{tr("+ Додати підзадачу", "+ Add subtask")}</span>
          </button>

          <div className="flex items-center gap-3">
            {lastSaved && (
              <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1 animate-in fade-in">
                <Check className="w-3 h-3" /> {tr("Збережено", "Saved")}
              </span>
            )}
            <span className="text-[11px] text-stone-400 font-normal">
              {tr("Натисніть Enter для переходу до наступного пункту", "Press Enter to move to the next item")}
            </span>
          </div>
        </div>

        {/* Reference requirements */}
        {showReference && referenceCriteria.length > 0 && (
          <div className="mt-3 p-4 bg-amber-50/70 rounded-xl border border-amber-300/80 space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-950">
                  {tr("Еталонне технічне завдання (ТЗ від Tech Lead)", "Reference requirements (Tech Lead)")}
                </h4>
              </div>
              <span className="text-[10px] font-semibold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-200">
                {tr("Зразок вимог", "Sample requirements")}
              </span>
            </div>

            <p className="text-[11px] text-stone-600 leading-relaxed">
              {tr("Ось які технічні вимоги досвідчений бекенд-інженер сформулював би з розповіді замовника. Звірте свій план із цим списком:", "Compare your plan with these authored technical requirements:")}
            </p>

            <div className="space-y-2 pt-1">
              {referenceCriteria.map((crit, idx) => {
                const isAlreadyAdded = userTasks.some((t) => t.text.trim() === crit.trim());

                return (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-3 p-2.5 bg-white/95 rounded-xl border border-amber-200/90 text-xs shadow-2xs"
                  >
                    <div className="flex items-start gap-2 flex-1">
                      <span className="font-bold text-amber-900 bg-amber-100/90 px-1.5 py-0.5 rounded text-[10px] shrink-0 border border-amber-200 mt-0.5">
                        {tr(`Критерій #${idx + 1}`, `Criterion #${idx + 1}`)}
                      </span>
                      <span lang="uk" className="leading-relaxed text-stone-800">{crit}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyReferenceItem(crit)}
                      disabled={isAlreadyAdded}
                      className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-lg border transition-all flex items-center gap-1 cursor-pointer ${
                        isAlreadyAdded
                          ? "bg-stone-100 text-stone-400 border-stone-200 cursor-default"
                          : "bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50 hover:border-indigo-300 shadow-2xs"
                      }`}
                      title={isAlreadyAdded ? tr("Вже додано до ваших підзадач", "Already in your subtasks") : tr("Скопіювати у ваші підзадачі", "Copy into your subtasks")}
                    >
                      <ArrowDownToLine className="w-3 h-3" />
                      <span>{isAlreadyAdded ? tr("У плані ✓", "In plan ✓") : tr("+ У мої підзадачі", "+ To my subtasks")}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
