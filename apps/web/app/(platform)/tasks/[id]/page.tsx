"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { TaskDetail, TaskStatus } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { CodeEditor } from "@/components/ui/CodeEditor";
import {
  ArrowLeft,
  Play,
  RotateCcw,
  Sparkles,
  CheckCircle,
  Lightbulb,
  CheckSquare,
  Square,
  Terminal,
  Clock,
  Code2,
} from "lucide-react";
import { TaskPrerequisitesCard } from "@/components/tasks/TaskPrerequisitesCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MarkdownView } from "@/components/ui/MarkdownView";

const TaskBrief = React.memo(function TaskBrief({ title, brief }: { title: string; brief: string }) {
  return (
    <div>
      <h1 className="text-xl font-bold text-stone-900 mb-2">{title}</h1>
      <MarkdownView content={brief} />
    </div>
  );
});

const TaskHintsList = React.memo(function TaskHintsList({
  hints,
}: {
  hints: { hint_level: number; content: string }[];
}) {
  if (hints.length === 0) {
    return (
      <p className="text-xs text-stone-400">
        Застрягли? Відкрийте підказку, щоб отримати спрямування без спойлерів.
      </p>
    );
  }
  return (
    <div className="space-y-2.5">
      {hints.map((hint, idx) => (
        <div
          key={idx}
          className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 text-xs text-stone-800 leading-relaxed"
        >
          <span className="font-bold text-amber-900 block mb-1">
            Підказка {hint.hint_level}:
          </span>
          <MarkdownView content={hint.content} />
        </div>
      ))}
    </div>
  );
});

export default function TaskPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [task, setTask] = React.useState<TaskDetail | null>(null);
  const [code, setCode] = React.useState("");
  const [checkedCriteria, setCheckedCriteria] = React.useState<Record<number, boolean>>({});
  const [hints, setHints] = React.useState<{ hint_level: number; content: string }[]>([]);
  const [hintsUsed, setHintsUsed] = React.useState(0);
  const [totalHints, setTotalHints] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);

  // Execution state
  const [isRunning, setIsRunning] = React.useState(false);
  const [output, setOutput] = React.useState<{
    stdout: string;
    stderr: string;
    status: string;
    exit_code?: number;
  } | null>(null);

  // Hints state
  const [isLoadingHint, setIsLoadingHint] = React.useState(false);

  // Completion modal state
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [rating, setRating] = React.useState<number>(4);
  const [isSubmittingRating, setIsSubmittingRating] = React.useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = React.useState(false);

  const fetchTask = React.useCallback(() => {
    setIsLoading(true);
    api.getTask(id)
      .then((data) => {
        setTask(data);
        setCode(data.starter_code || "# Напишіть ваше рішення тут\n");
        setHints(data.revealed_hints || []);
        setHintsUsed(data.hints_used || 0);
        setTotalHints(data.total_hints || 0);
        if (data.self_rating) setRating(data.self_rating);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [id]);

  React.useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  const handleRunCode = async () => {
    setIsRunning(true);
    setOutput(null);
    try {
      const res = await api.runCode(code);
      setOutput(res);
    } catch (err: unknown) {
      const error = err as Error;
      setOutput({
        stdout: "",
        stderr: error.message || "Помилка виклику середовища виконання.",
        status: "error",
        exit_code: 1,
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleGetHint = async () => {
    if (!task) return;
    setIsLoadingHint(true);
    try {
      const res = await api.getTaskHint(task.id);
      if (res.content) {
        setHints((prev) => [...prev, { hint_level: res.hint_level, content: res.content }]);
        setHintsUsed(res.hints_used);
        setTotalHints(res.total_hints);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingHint(false);
    }
  };

  const handleResetCode = () => {
    setIsResetConfirmOpen(true);
  };

  const confirmResetCode = () => {
    if (!task) return;
    setCode(task.starter_code || "");
    setOutput(null);
    setIsResetConfirmOpen(false);
  };

  const handleToggleCriteria = (idx: number) => {
    setCheckedCriteria((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleCompleteTask = async () => {
    if (!task) return;
    setIsSubmittingRating(true);
    try {
      await api.updateTask(task.id, "completed", rating);
      setIsModalOpen(false);
      fetchTask();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmittingRating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse p-6">
        <div className="h-8 w-48 bg-stone-200 rounded"></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-96 bg-stone-200 rounded-2xl"></div>
          <div className="h-96 bg-stone-200 rounded-2xl"></div>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="p-12 text-center">
        <p className="text-stone-600 mb-4">Завдання не знайдено.</p>
        <Link href="/roadmap">
          <Button variant="secondary">До карти знань</Button>
        </Link>
      </div>
    );
  }

  const isCompleted = task.status === "completed";

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={`/modules/${task.node_id}`}
            className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-stone-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" /> До модуля
          </Link>
          <span className="text-stone-300">/</span>
          <Badge variant={isCompleted ? "success" : task.status === "in_progress" ? "warning" : "neutral"}>
            {isCompleted ? "Виконано" : task.status === "in_progress" ? "В процесі" : "Не розпочато"}
          </Badge>
          <span className="text-xs font-medium text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
            {task.task_kind}
          </span>
          <span className="flex items-center text-xs text-stone-500">
            <Clock className="w-3.5 h-3.5 mr-1" /> ~{task.estimated_minutes} хв
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/mentor?prompt=${encodeURIComponent(`Допоможи мені розібратися із завданням: "${task.title}". Опис: ${task.brief}`)}`}
          >
            <Button variant="ghost" size="sm" className="text-indigo-600 hover:bg-indigo-50">
              <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" />
              Підказка від ІІ-наставника
            </Button>
          </Link>
          <Button
            onClick={() => setIsModalOpen(true)}
            variant={isCompleted ? "secondary" : "primary"}
            className={isCompleted ? "border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100" : "bg-emerald-600 hover:bg-emerald-500 text-white"}
          >
            <CheckCircle className="w-4 h-4 mr-1.5" />
            {isCompleted ? "Оновити оцінку" : "Завершити завдання"}
          </Button>
        </div>
      </div>

      {/* Main Grid: Left Spec, Right Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Brief, Criteria & Hints */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="p-6 space-y-5">
            <TaskBrief title={task.title} brief={task.brief} />

            {/* Prerequisites & Required Competencies */}
            {task.prerequisites && task.prerequisites.length > 0 && (
              <div className="pt-2">
                <TaskPrerequisitesCard prerequisites={task.prerequisites} />
              </div>
            )}

            {/* Acceptance Criteria */}
            {task.acceptance_criteria && task.acceptance_criteria.length > 0 && (
              <div className="pt-4 border-t border-stone-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
                  Критерії прийомки (DoD)
                </h3>
                <div className="space-y-2">
                  {task.acceptance_criteria.map((criterion, idx) => {
                    const isChecked = !!checkedCriteria[idx];
                    return (
                      <div
                        key={idx}
                        onClick={() => handleToggleCriteria(idx)}
                        className={`flex items-start gap-2.5 p-2.5 rounded-lg cursor-pointer transition-all border text-xs sm:text-sm ${
                          isChecked
                            ? "bg-emerald-50/60 border-emerald-200 text-emerald-950"
                            : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100/70"
                        }`}
                      >
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-stone-400 mt-0.5 shrink-0" />
                        )}
                        <span className={isChecked ? "line-through text-stone-500" : ""}>{criterion}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Progressive Hints Section */}
            <div className="pt-4 border-t border-stone-100">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  Підказки ({hintsUsed}/{totalHints || hints.length})
                </h3>
                {hintsUsed < totalHints && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleGetHint}
                    disabled={isLoadingHint}
                    className="text-xs text-amber-700 hover:bg-amber-50 h-7 px-2"
                  >
                    {isLoadingHint ? "Завантаження..." : `Відкрити підказку #${hintsUsed + 1}`}
                  </Button>
                )}
              </div>

              <TaskHintsList hints={hints} />
            </div>
          </Card>
        </div>

        {/* Right Column: Code Editor & Console */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="bg-[#1e1e1e] border-stone-800 overflow-hidden shadow-lg">
            {/* Editor Toolbar */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#252526] border-b border-stone-800 text-xs">
              <div className="flex items-center gap-2 text-stone-300">
                <Code2 className="w-4 h-4 text-emerald-400" />
                <span className="font-mono font-medium">solution.py</span>
                <span className="text-stone-500">Python 3.12</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetCode}
                  className="text-stone-400 hover:text-stone-200 hover:bg-stone-800 h-7 px-2.5 text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" /> Скинути
                </Button>
                <Button
                  size="sm"
                  onClick={handleRunCode}
                  disabled={isRunning}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium h-7 px-3 text-xs"
                >
                  <Play className="w-3.5 h-3.5 mr-1 fill-current" />
                  {isRunning ? "Виконання..." : "Запустити код"}
                </Button>
              </div>
            </div>

            {/* CodeMirror Workspace */}
            <div className="p-1">
              <CodeEditor
                value={code}
                onChange={setCode}
                className="min-h-[420px] max-h-[580px] border-none rounded-none"
              />
            </div>

            {/* Console Output Terminal */}
            <div className="bg-[#18181b] border-t border-stone-800 p-4 font-mono text-xs">
              <div className="flex items-center justify-between text-stone-400 mb-2">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4" />
                  <span className="font-semibold uppercase tracking-wider text-[11px]">Термінал / Вивід</span>
                </div>
                {output && (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      output.exit_code === 0 || output.status === "success"
                        ? "bg-emerald-900/60 text-emerald-400"
                        : "bg-rose-900/60 text-rose-400"
                    }`}
                  >
                    Exit code: {output.exit_code ?? (output.status === "success" ? 0 : 1)}
                  </span>
                )}
              </div>

              {output ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {output.stdout && (
                    <pre className="text-emerald-300 whitespace-pre-wrap">{output.stdout}</pre>
                  )}
                  {output.stderr && (
                    <pre className="text-rose-400 whitespace-pre-wrap">{output.stderr}</pre>
                  )}
                  {!output.stdout && !output.stderr && (
                    <p className="text-stone-500 italic">Код завершився без виводу в stdout/stderr.</p>
                  )}
                </div>
              ) : (
                <p className="text-stone-500 italic">
                  Натисніть «Запустити код», щоб скомпілювати та перевірити роботу програми.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Completion & SM-2 Self-Rating Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Завершення завдання та оцінка засвоєння"
      >
        <div className="p-6 space-y-6">
          <p className="text-sm text-stone-600 leading-relaxed">
            Оцініть, наскільки легко вам далося це завдання. Це налаштовує алгоритм інтервального
            повторення (SM-2) для планування повторень у вашому щоденному плані:
          </p>

          <div className="space-y-2.5">
            {[
              { val: 1, label: "1 — Дуже важко", desc: "Підглядав готовий розв'язок, треба повторити завтра" },
              { val: 2, label: "2 — Важко", desc: "Використав кілька підказок, писав із зусиллями" },
              { val: 3, label: "3 — Нормально", desc: "Витратив багато часу, але впорався сам" },
              { val: 4, label: "4 — Добре", desc: "Написав розв'язок самостійно без підказок" },
              { val: 5, label: "5 — Ідеально", desc: "Впевнено орієнтуюсь у темі, написав легко і чисто" },
            ].map((option) => (
              <label
                key={option.val}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  rating === option.val
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950 font-medium shadow-xs"
                    : "bg-white border-stone-200 hover:bg-stone-50 text-stone-700"
                }`}
              >
                <input
                  type="radio"
                  name="sm2_rating"
                  value={option.val}
                  checked={rating === option.val}
                  onChange={() => setRating(option.val)}
                  className="mt-1 text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <span className="font-semibold block text-sm">{option.label}</span>
                  <span className="text-xs text-stone-500 font-normal">{option.desc}</span>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              Скасувати
            </Button>
            <Button
              onClick={handleCompleteTask}
              disabled={isSubmittingRating}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              {isSubmittingRating ? "Збереження..." : "Підтвердити та запланувати"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reset Code Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={confirmResetCode}
        title="Скинути код завдання?"
        description="Ваш поточний написаний код буде замінено на стартовий шаблон завдання."
        confirmText="Скинути код"
        cancelText="Скасувати"
        variant="warning"
        iconType="reset"
      />
    </div>
  );
}
