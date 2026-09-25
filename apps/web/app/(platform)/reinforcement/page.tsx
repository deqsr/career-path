"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { ReinforcementTask, XPProfile } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { XPBar } from "@/components/ui/XPBar";
import {
  RotateCcw,
  Zap,
  CheckCircle2,
  Lock,
  Clock,
  Code2,
  Sparkles,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export default function ReinforcementPage() {
  const [tasks, setTasks] = React.useState<ReinforcementTask[]>([]);
  const [xpProfile, setXpProfile] = React.useState<XPProfile | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Active task answering state
  const [activeTaskId, setActiveTaskId] = React.useState<string | null>(null);
  const [solutionInput, setSolutionInput] = React.useState<string>("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitResult, setSubmitResult] = React.useState<{
    task_id: string;
    xp_awarded: number;
    message: string;
    did_level_up: boolean;
  } | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const [tasksData, xpData] = await Promise.all([
        api.reinforcementTasks().catch(() => []),
        api.xpProfile().catch(() => null),
      ]);
      setTasks(tasksData);
      setXpProfile(xpData);
      if (tasksData.length > 0 && !activeTaskId) {
        const firstAvailable = tasksData.find((t) => t.is_available) || tasksData[0];
        setActiveTaskId(firstAvailable.id);
        setSolutionInput(firstAvailable.starter_code || "");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [activeTaskId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectTask = (task: ReinforcementTask) => {
    setActiveTaskId(task.id);
    setSolutionInput(task.starter_code || "");
    setSubmitResult(null);
  };

  const handleSubmitSolution = async () => {
    if (!activeTaskId || !solutionInput.trim()) return;

    setIsSubmitting(true);
    setSubmitResult(null);

    try {
      const res = await api.submitReinforcement(activeTaskId, solutionInput);
      setSubmitResult({
        task_id: activeTaskId,
        xp_awarded: res.xp_awarded,
        message: res.message,
        did_level_up: res.did_level_up,
      });

      // Refresh XP profile
      const updatedXp = await api.xpProfile().catch(() => null);
      if (updatedXp) setXpProfile(updatedXp);

      // Refresh task list
      const updatedTasks = await api.reinforcementTasks().catch(() => []);
      setTasks(updatedTasks);
    } catch (err: any) {
      setErrorMessage(err.message || "Помилка при збереженні розв'язку. Спробуйте пізніше.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeTask = tasks.find((t) => t.id === activeTaskId);

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 animate-pulse">
        <div className="h-28 bg-stone-200/60 rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-5 h-80 bg-stone-100 rounded-2xl" />
          <div className="md:col-span-7 h-80 bg-stone-100 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-xs font-semibold text-amber-800">
          <RotateCcw className="w-3.5 h-3.5" />
          Інтервальне закріплення знань
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          Закріплюючі завдання та бонуси
        </h1>
        <p className="text-stone-600 text-sm max-w-2xl leading-relaxed">
          Практичні задачі для довготривалої пам'яті. Виконуйте періодичні челенджі з пройдених тем, щоб підвищувати свій рівень та заробляти бонусні XP.
        </p>
      </div>

      {/* Gamification Level Banner */}
      <XPBar profile={xpProfile} />

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: List of Reinforcement Tasks */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-700">
              Доступні челенджі ({tasks.filter((t) => t.is_available).length})
            </span>
            <span className="text-[11px] text-stone-400">Оновлення щотижня</span>
          </div>

          <div className="space-y-2.5">
            {tasks.length === 0 ? (
              <Card className="p-8 text-center text-stone-500 bg-stone-50 rounded-2xl border-dashed">
                <p className="text-xs">
                  Завдання з'являться після того, як ви почнете виконувати практичні таски у модулях.
                </p>
              </Card>
            ) : (
              tasks.map((task) => {
                const isSelected = task.id === activeTaskId;

                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => handleSelectTask(task)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all ${
                      isSelected
                        ? "bg-amber-50/50 border-amber-300 ring-2 ring-amber-400/20 shadow-xs"
                        : "bg-white border-stone-200 hover:border-stone-300 hover:bg-stone-50/50 shadow-2xs"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <h4
                        className={`text-sm font-bold truncate ${
                          isSelected ? "text-amber-950" : "text-stone-900"
                        }`}
                      >
                        {task.title}
                      </h4>
                      <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md shrink-0">
                        +{task.bonus_xp} XP
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-stone-500 mb-2">
                      <span className="bg-stone-100 text-stone-700 px-2 py-0.5 rounded text-[11px] font-medium truncate">
                        {task.node_title}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-stone-100">
                      {task.is_available ? (
                        <span className="text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Доступно зараз
                        </span>
                      ) : (
                        <span className="text-stone-400 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Доступно через{" "}
                          {task.cooldown_remaining_hours} год
                        </span>
                      )}

                      {task.is_completed_once && (
                        <span className="text-stone-400 italic">Виконувалось раніше</span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Active Task Workspace & Submission */}
        <div className="lg:col-span-7">
          {activeTask ? (
            <Card className="p-6 bg-white border-stone-200 shadow-xs space-y-5 rounded-2xl">
              {/* Task Header */}
              <div className="space-y-2 border-b border-stone-100 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-100/70 px-2.5 py-0.5 rounded-md">
                    Закріплення: {activeTask.node_title}
                  </span>
                  <span className="text-xs font-extrabold text-amber-700 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    +{activeTask.bonus_xp} XP
                  </span>
                </div>
                <h2 className="text-xl font-bold text-stone-900">{activeTask.title}</h2>
                <p className="text-sm text-stone-700 leading-relaxed">{activeTask.prompt}</p>
              </div>

              {/* Solution Criteria */}
              {activeTask.solution_criteria && activeTask.solution_criteria.length > 0 && (
                <div className="space-y-2 bg-stone-50 p-4 rounded-xl border border-stone-200/80 text-xs">
                  <span className="font-bold text-stone-800 block">Критерії перевірки:</span>
                  <ul className="space-y-1 list-disc list-inside text-stone-600">
                    {activeTask.solution_criteria.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Submission Result Notice */}
              {submitResult && (
                <div
                  className={`p-4 rounded-xl border text-xs sm:text-sm animate-fadeIn space-y-2 ${
                    submitResult.did_level_up
                      ? "bg-amber-50 border-amber-300 text-amber-900"
                      : "bg-emerald-50 border-emerald-300 text-emerald-900"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>{submitResult.message}</span>
                  </div>
                  {submitResult.did_level_up && (
                    <div className="p-2 bg-amber-100/80 rounded-lg font-bold text-amber-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      Вітаємо з підвищенням інженерного рівня!
                    </div>
                  )}
                </div>
              )}

              {/* Solution Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Code2 className="w-4 h-4 text-indigo-600" />
                    Ваш розв'язок коду або відповідь:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSolutionInput(activeTask.starter_code || "")}
                    className="text-stone-400 hover:text-stone-700 text-[11px]"
                  >
                    Скинути до початкового
                  </button>
                </div>

                <textarea
                  value={solutionInput}
                  onChange={(e) => setSolutionInput(e.target.value)}
                  rows={10}
                  placeholder="# Напишіть ваш код тут..."
                  className="w-full font-mono text-xs sm:text-sm text-stone-900 bg-stone-50/70 p-4 rounded-xl border border-stone-200 focus:outline-none focus:ring-1 focus:ring-amber-500 leading-relaxed"
                />
              </div>

              {/* Bottom Actions */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-stone-400">
                  Повторне проходження буде доступне через {activeTask.cooldown_days} днів.
                </span>

                <Button
                  onClick={handleSubmitSolution}
                  disabled={isSubmitting || !solutionInput.trim()}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs sm:text-sm shadow-xs"
                >
                  <Zap className="w-4 h-4 mr-1.5 fill-current" />
                  {isSubmitting ? "Перевірка..." : `Здати розв'язок (+${activeTask.bonus_xp} XP)`}
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-16 text-center text-stone-500 bg-stone-50/50 border-stone-200 rounded-2xl">
              Оберіть закріплююче завдання зі списку ліворуч.
            </Card>
          )}
        </div>
      </div>

      {/* System Message Alert Dialog */}
      <ConfirmDialog
        isOpen={Boolean(errorMessage)}
        onClose={() => setErrorMessage(null)}
        onConfirm={() => setErrorMessage(null)}
        title="Повідомлення"
        description={errorMessage || ""}
        confirmText="Зрозуміло"
        cancelText=""
        variant="info"
        iconType="warning"
      />
    </div>
  );
}
