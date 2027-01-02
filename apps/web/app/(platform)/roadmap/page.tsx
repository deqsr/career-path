"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { Diagnostic } from "@/components/Diagnostic";
import { AdaptiveNextStep } from "./AdaptiveNextStep";
import { RoadmapNode, XPProfile } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { XPBar } from "@/components/ui/XPBar";
import {
  Lock,
  Unlock,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  BookOpen,
  Code2,
  Sparkles,
  Compass,
  ArrowRight,
  Check,
  Brain,
} from "lucide-react";

export default function RoadmapPage() {
  const { locale } = useTranslation();
  const english = locale === "en";
  const [diagnosticOpen, setDiagnosticOpen] = React.useState(false);
  const [diagnosticUnknown, setDiagnosticUnknown] = React.useState(false);
  const diagnosticTrigger = React.useRef<HTMLButtonElement>(null);
  const diagnosticHeading = React.useRef<HTMLHeadingElement>(null);
  const wasDiagnosticOpen = React.useRef(false);
  const [nodes, setNodes] = React.useState<RoadmapNode[]>([]);
  const [xpProfile, setXpProfile] = React.useState<XPProfile | null>(null);
  const [expandedNodes, setExpandedNodes] = React.useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = React.useState(true);
  const [nodesLoaded, setNodesLoaded] = React.useState(false);
  const [nodesFailed, setNodesFailed] = React.useState(false);
  const [xpFailed, setXpFailed] = React.useState(false);
  const [offline, setOffline] = React.useState(false);
  const [revision, setRevision] = React.useState(0);
  const epoch = React.useRef(0);
  const autoExpanded = React.useRef(false);

  React.useEffect(() => {
    const onOffline = () => {
      epoch.current += 1;
      setOffline(true); setNodesFailed(true); setXpFailed(true); setIsLoading(false);
    };
    const onOnline = () => setOffline(false);
    if (navigator.onLine === false) onOffline();
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);
  React.useEffect(() => {
    if (navigator.onLine === false) {
      setNodesFailed(true); setXpFailed(true); setIsLoading(false);
      return;
    }
    let active = true;
    const requestEpoch = ++epoch.current;
    const valid = () => active && requestEpoch === epoch.current;
    setIsLoading(true);
    Promise.allSettled([
      api.roadmap().then(data => {
        if (!valid()) return;
        setNodes(data.nodes); setNodesLoaded(true); setNodesFailed(false);
        if (!autoExpanded.current) {
          autoExpanded.current = true;
          const activeNode = data.nodes.find(n => n.unlocked && (n.task_count === 0 || n.completed_tasks < n.task_count));
          if (activeNode) setExpandedNodes({ [activeNode.id]: true });
        }
      }).catch(() => { if (valid()) setNodesFailed(true); }),
      api.xpProfile().then(data => {
        if (valid()) { setXpProfile(data); setXpFailed(false); }
      }).catch(() => { if (valid()) setXpFailed(true); }),
    ]).finally(() => { if (valid()) setIsLoading(false); });
    return () => { active = false; };
  }, [revision]);

  React.useEffect(() => {
    if (wasDiagnosticOpen.current && !diagnosticOpen) {
      const trigger = diagnosticTrigger.current;
      if (trigger && !trigger.disabled) trigger.focus();
      else diagnosticHeading.current?.focus();
    }
    wasDiagnosticOpen.current = diagnosticOpen;
  }, [diagnosticOpen]);

  const refresh = () => {
    if (offline || navigator.onLine === false || isLoading || diagnosticOpen) return;
    setIsLoading(true); setRevision(value => value + 1);
  };

  const toggleExpand = (nodeId: string) => {
    setExpandedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  if (isLoading && !nodesLoaded && revision === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-pulse">
        <div className="h-28 bg-stone-200/60 rounded-2xl" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-stone-100 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  // Calculate overall metrics
  const totalTasks = nodes.reduce((acc, n) => acc + (n.task_count || 0), 0);
  const completedTasks = nodes.reduce((acc, n) => acc + (n.completed_tasks || 0), 0);
  const completedNodesCount = nodes.filter(
    (n) => n.task_count > 0 && n.completed_tasks === n.task_count
  ).length;
  const overallPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const totalHours = nodes.reduce((acc, n) => acc + (n.estimated_hours || 0), 0);

  return (
    <div className="min-w-0 w-full space-y-8 max-w-4xl mx-auto pb-12">
      {/* Header & Vision Statement */}
      <div className="space-y-2 text-center sm:text-left">
        <div className="inline-flex max-w-full min-w-0 items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-xs font-semibold text-indigo-700 mb-1">
          <Compass className="w-3.5 h-3.5 shrink-0" />
          {english ? "Junior Python Backend career track 2026" : "Кар'єрний трек Junior Python Backend 2026"}
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          {english ? "Developer roadmap" : "Дорожня карта розробника"}
        </h1>
        <p className="text-stone-600 text-sm sm:text-base leading-relaxed max-w-3xl">
          {english ? "A structured engineering track from the fundamentals to job preparation. Practice how to review and verify code." : "Послідовний інженерний трек від абсолютного нуля до комерційного офферу. Кожен модуль перевірений вимогами ринку праці."}
        </p>
      </div>

      {(offline || nodesFailed || xpFailed || isLoading) && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        {offline ? (english ? "Offline. Previously loaded curriculum and progress stay visible; freshness is unconfirmed. Reconnect and retry manually." : "Немає з’єднання. Раніше завантажені курс і прогрес залишаються видимими; актуальність не підтверджено. Після відновлення зв’язку повторіть вручну.") : isLoading ? (english ? "Refreshing curriculum and progress. Previous figures are not yet confirmed fresh." : "Оновлюємо курс і прогрес. Актуальність попередніх показників ще не підтверджено.") : (english ? "Could not refresh all data. Previously loaded figures are not confirmed fresh." : "Не вдалося оновити всі дані. Актуальність попередніх показників не підтверджено.")}
        <button type="button" disabled={offline || isLoading || diagnosticOpen} onClick={refresh} className="ml-2 font-semibold underline disabled:opacity-50">{english ? "Retry loading" : "Повторити завантаження"}</button>
      </div>}
      <AdaptiveNextStep offline={offline} modules={nodes.filter(node => node.unlocked)} modulesFresh={nodesLoaded && !nodesFailed && !isLoading} />

      {nodes.some(n => n.unlocked) && (
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5">
          <h2 ref={diagnosticHeading} tabIndex={-1} className="font-semibold text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Not sure which module to start with?" : "Не знаєте, з якого модуля почати?"}</h2>
          <p className="mt-1 text-sm text-stone-600">{english ? "Check the fundamentals and choose where to practice reviewing code, including AI-generated solutions." : "Перевірте базу й оберіть, де потренувати перевірку коду, зокрема рішень ШІ."}</p>
          {diagnosticUnknown && <p role="status" className="mt-2 text-sm text-amber-800">{english ? "A diagnostic submission has an unknown outcome. No new diagnostic in this open page; do not resubmit without checking." : "Результат попередньої діагностики невідомий. У цій відкритій сторінці нова діагностика недоступна; не надсилайте повторно без перевірки."}</p>}
          <button ref={diagnosticTrigger} type="button" className="mt-3 min-h-11 max-w-full rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2" disabled={offline || nodesFailed || isLoading || diagnosticUnknown} onClick={() => { if (navigator.onLine !== false) setDiagnosticOpen(true); }}>{english ? "Take the diagnostic" : "Пройти діагностику"}</button>
        </section>
      )}
      {diagnosticOpen && <Diagnostic nodes={nodes} offline={offline} onSubmissionUnknown={() => setDiagnosticUnknown(true)} onClose={() => setDiagnosticOpen(false)} />}

      {/* Gamification & Global Progress Dashboard */}
      <div className="grid min-w-0 grid-cols-1 md:grid-cols-12 gap-4">
        <div className="min-w-0 md:col-span-7">
          {xpProfile ? <XPBar profile={xpProfile} /> : <p className="rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-600">{english ? "XP data unavailable." : "Дані XP недоступні."}</p>}
          {xpProfile && (offline || xpFailed || isLoading) && <p className="mt-1 text-xs text-amber-800">{english ? "Previous XP snapshot." : "Попередній знімок XP."}</p>}
        </div>

        {nodesLoaded ? <div className="min-w-0 md:col-span-5 p-3 sm:p-5 bg-white border border-stone-200 rounded-2xl shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap gap-1 justify-between items-center text-xs text-stone-500 mb-1">
              <span className="font-semibold uppercase tracking-wider text-stone-700">{english ? "Overall progress" : "Загальний прогрес"}</span>
              <span className="font-bold text-indigo-600 text-sm">{overallPercent}%</span>
            </div>
            <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 min-[360px]:grid-cols-3 gap-2 pt-2 border-t border-stone-100 text-center">
            <div>
              <div className="text-base font-bold text-stone-900">
                {completedNodesCount} / {nodes.length}
              </div>
              <div className="text-[11px] text-stone-500">{english ? "modules" : "модулів"}</div>
            </div>
            <div>
              <div className="text-base font-bold text-emerald-600">
                {completedTasks} / {totalTasks}
              </div>
              <div className="text-[11px] text-stone-500">{english ? "practice tasks" : "практик"}</div>
            </div>
            <div>
              <div className="text-base font-bold text-stone-700">~{totalHours}</div>
              <div className="text-[11px] text-stone-500">{english ? "course hours" : "годин курсу"}</div>
            </div>
          </div>
        </div> : <p className="md:col-span-5 rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-600">{english ? "Curriculum and progress unavailable; no zero progress inferred." : "Курс і прогрес недоступні; нульовий прогрес не припускається."}</p>}
      </div>

      {/* Clean Vertical Timeline Layout */}
      <div className="relative min-w-0 pl-7 sm:pl-10 space-y-6 before:absolute before:left-3 sm:before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-stone-200">
        {nodes.map((node, index) => {
          const isCompleted = node.task_count > 0 && node.completed_tasks === node.task_count;
          const isActive = node.unlocked && !isCompleted;
          const progress = node.task_count > 0 ? (node.completed_tasks / node.task_count) * 100 : 0;
          const isExpanded = Boolean(expandedNodes[node.id]);

          return (
            <div key={node.id} className="relative min-w-0 group">
              {/* Step indicator node on timeline */}
              <div
                className={`absolute -left-4 sm:-left-6 top-6 -translate-x-1/2 w-6 h-6 sm:w-8 sm:h-8 rounded-full border-4 border-white shadow-xs flex items-center justify-center font-bold text-xs transition-transform group-hover:scale-110 z-10 ${
                  isCompleted
                    ? "bg-emerald-500 text-white"
                    : node.unlocked
                    ? isActive
                      ? "bg-indigo-600 text-white ring-4 ring-indigo-100"
                      : "bg-white text-stone-700 border-2 border-stone-300"
                    : "bg-stone-100 text-stone-400 border border-stone-200"
                }`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4 stroke-[3]" />
                ) : node.unlocked ? (
                  index + 1
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
              </div>

              {/* Main Module Card */}
              <Card
                className={`min-w-0 transition-all duration-200 rounded-2xl overflow-hidden border ${
                  isActive
                    ? "border-indigo-400/80 shadow-md ring-2 ring-indigo-500/10 bg-white"
                    : node.unlocked
                    ? "border-stone-200 hover:border-stone-300 hover:shadow-xs bg-white"
                    : "opacity-75 bg-stone-50/70 border-stone-200"
                }`}
              >
                <div className="min-w-0 p-3 sm:p-6 space-y-4">
                  {/* Top Bar: Sequence Tag, Market Relevance, Status Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 bg-stone-100 px-2.5 py-1 rounded-md">
                        {english ? "Module " : "Модуль "}{String(index + 1).padStart(2, "0")}
                      </span>
                      {node.market_relevance && (
                        <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50/80 border border-indigo-100 px-2.5 py-0.5 rounded-md">
                          {english ? "🎯 Market relevance" : "🎯 Вимога ринку"}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {isCompleted && <Badge variant="success">{english ? "Completed ✓" : "Завершено ✓"}</Badge>}
                      {isActive && <Badge variant="info">{english ? "Current stage" : "Поточний етап"}</Badge>}
                      {!node.unlocked && (
                        <span className="text-xs text-stone-400 flex items-center gap-1 font-medium bg-stone-100 px-2 py-0.5 rounded">
                          <Lock className="w-3 h-3" /> {english ? "Locked" : "Заблоковано"}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Title & Summary */}
                  <div>
                    <h3 className="[overflow-wrap:anywhere] text-lg sm:text-xl font-bold text-stone-900 group-hover:text-indigo-600 transition-colors">
                      {node.title}
                    </h3>
                    <p className="[overflow-wrap:anywhere] whitespace-pre-wrap text-sm text-stone-600 mt-1 leading-relaxed">
                      {node.summary}
                    </p>
                  </div>

                  {/* Progress & Estimates (if unlocked) */}
                  {node.unlocked ? (
                    <div className="space-y-2 pt-1">
                      <ProgressBar
                        progress={progress}
                        label={english ? `Tasks completed: ${node.completed_tasks} of ${node.task_count}` : `Виконано завдань: ${node.completed_tasks} з ${node.task_count}`}
                      />
                      <div className="flex flex-wrap items-center gap-2 justify-between text-xs text-stone-500 pt-1">
                        <span>~{node.estimated_hours} {english ? "hours of practice" : "годин інтенсиву"}</span>
                        <span className="text-emerald-700 font-medium">
                          +{node.task_count * 50} {english ? "XP for all tasks" : "XP за всі завдання"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    node.prerequisites &&
                    node.prerequisites.length > 0 && (
                      <div className="[overflow-wrap:anywhere] text-xs text-stone-500 bg-stone-100/70 p-3 rounded-xl border border-stone-200/60">
                        <span className="font-semibold text-stone-700">{english ? "Prerequisites: " : "Необхідні передумови: "}</span>
                        {node.prerequisites.join(", ")}
                      </div>
                    )
                  )}

                  {/* Action Bar & Accordion Trigger */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
                    {node.unlocked ? (
                      <>
                        <button
                          type="button"
                          aria-expanded={isExpanded} onClick={() => toggleExpand(node.id)}
                          className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 transition-colors py-1.5 px-2 rounded-lg hover:bg-stone-50"
                        >
                          {isExpanded ? (
                            <>
                              {english ? "Collapse details" : "Згорнути деталі"} <ChevronDown className="w-4 h-4 shrink-0 rotate-180 transition-transform" />
                            </>
                          ) : (
                            <>
                              {english ? `View lessons and tasks (${node.lessons?.length || 0} lessons, ${node.task_count} tasks)` : `Переглянути уроки та завдання (${node.lessons?.length || 0} уроків, ${node.task_count} задач)`}{" "}
                              <ChevronDown className="w-4 h-4 shrink-0 transition-transform" />
                            </>
                          )}
                        </button>

                        <Link
                          href={`/modules/${node.id}`}
                          className={`inline-flex min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 items-center gap-2 text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl transition-all shadow-2xs ${
                            isActive
                              ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                              : "bg-stone-100 hover:bg-stone-200 text-stone-800"
                          }`}
                        >
                          {isActive ? (english ? "Continue learning" : "Продовжити навчання") : (english ? "Open module" : "Перейти до модуля")}
                          <ArrowRight className="w-4 h-4 shrink-0" />
                        </Link>
                      </>
                    ) : (
                      <div className="text-xs text-stone-400 italic flex items-center gap-1.5">
                        <Unlock className="w-3.5 h-3.5" />
                        {english ? "Complete previous modules to unlock" : "Завершіть попередні модулі для відкриття"}
                      </div>
                    )}
                  </div>
                </div>

                {/* Expanded Module Details: Lessons & Tasks Preview */}
                {node.unlocked && isExpanded && (
                  <div className="min-w-0 bg-stone-50/70 border-t border-stone-100 p-3 sm:p-6 space-y-4 animate-fadeIn">
                    <div className="grid min-w-0 grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Lessons column */}
                      <div className="min-w-0 space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                          {english ? "Module lessons" : "Уроки модуля"} ({node.lessons?.length || 0})
                        </h4>
                        <div className="space-y-1.5">
                          {node.lessons && node.lessons.length > 0 ? (
                            node.lessons.map((lesson, lIdx) => (
                              <Link
                                key={lesson.id}
                                href={`/lessons/${lesson.id}`}
                                className="flex min-w-0 min-h-11 items-center justify-between gap-2 p-2.5 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 bg-white border border-stone-200/80 hover:border-indigo-300 hover:shadow-2xs transition-all text-xs group"
                              >
                                <div className="flex min-w-0 items-start gap-2 pr-1">
                                  <span className="w-5 h-5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-bold flex items-center justify-center shrink-0">
                                    {lIdx + 1}
                                  </span>
                                  <span className="font-medium min-w-0 text-stone-800 [overflow-wrap:anywhere] group-hover:text-indigo-600 transition-colors">
                                    {lesson.title}
                                  </span>
                                </div>
                                <ChevronRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-indigo-600 shrink-0" />
                              </Link>
                            ))
                          ) : (
                            <p className="text-xs text-stone-400 italic">{english ? "Lessons are syncing…" : "Уроки синхронізуються..."}</p>
                          )}
                        </div>
                      </div>

                      {/* Tasks column */}
                      <div className="min-w-0 space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                          <Code2 className="w-3.5 h-3.5 text-emerald-600" />
                          {english ? "Practice tasks" : "Практичні завдання"} ({node.tasks?.length || 0})
                        </h4>
                        <div className="space-y-1.5">
                          {node.tasks && node.tasks.length > 0 ? (
                            node.tasks.slice(0, 5).map((task, tIdx) => {
                              const isTaskDone = task.status === "completed";
                              return (
                                <Link
                                  key={task.id}
                                  href={`/tasks/${task.id}`}
                                  className="flex min-w-0 min-h-11 items-center justify-between gap-2 p-2.5 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 bg-white border border-stone-200/80 hover:border-emerald-300 hover:shadow-2xs transition-all text-xs group"
                                >
                                  <div className="flex min-w-0 items-start gap-2 pr-1">
                                    <span
                                      className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                        isTaskDone
                                          ? "bg-emerald-100 text-emerald-700"
                                          : "bg-stone-100 text-stone-600"
                                      }`}
                                    >
                                      {isTaskDone ? "✓" : tIdx + 1}
                                    </span>
                                    <span className="font-medium min-w-0 text-stone-800 [overflow-wrap:anywhere] group-hover:text-emerald-700 transition-colors">
                                      {task.title}
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded shrink-0">
                                    +50 XP
                                  </span>
                                </Link>
                              );
                            })
                          ) : (
                            <p className="text-xs text-stone-400 italic">{english ? "Tasks are syncing…" : "Завдання синхронізуються..."}</p>
                          )}
                          {node.tasks && node.tasks.length > 5 && (
                            <Link
                              href={`/modules/${node.id}`}
                              className="flex min-h-11 items-center justify-center text-center text-xs font-semibold text-indigo-600 hover:underline pt-1"
                            >
                              {english ? `+${node.tasks.length - 5} more practice tasks →` : `Ще +${node.tasks.length - 5} практичних завдань у модулі →`}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          );
        })}
      </div>
    </div>
  );
}
