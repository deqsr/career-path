"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, ArrowRight, GraduationCap } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { api } from "@/lib/api";
import type { TaskPrerequisite } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { isTaskOffline } from "./connection";

type Completion = "completed" | "incomplete" | "unknown";
type TopicStatus = Completion | "checking";

interface TaskPrerequisitesCardProps {
  prerequisites: TaskPrerequisite[];
  offline: boolean;
  sessionCurrent: () => boolean;
  onNavigate: (event: { preventDefault: () => void }) => void;
}

function lessonPathId(value: unknown): string | null {
  if (typeof value !== "string" || !value || value.trim() !== value || value === "." || value === ".." || /[\\/\u0000-\u001f\u007f]/.test(value)) return null;
  try { return encodeURIComponent(value); } catch { return null; }
}

function TaskPrerequisitesCardComponent({ prerequisites, offline, sessionCurrent, onNavigate }: TaskPrerequisitesCardProps) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [retry, setRetry] = React.useState(0);
  // Derive identity from the distinct IDs, not a freshly fetched task array.
  // The same canonical prerequisites must not trigger duplicate read batches.
  const idsKey = JSON.stringify([...new Set(prerequisites.map(p => p.lesson_id)
    .filter(id => lessonPathId(id) !== null))].sort());
  const check = React.useMemo(() => ({
    ids: JSON.parse(idsKey) as string[], offline, retry, sessionCurrent,
  }), [idsKey, offline, retry, sessionCurrent]);
  const [results, setResults] = React.useState<{ check: typeof check; values: Map<string, Completion> } | null>(null);

  React.useEffect(() => {
    let active = true;
    // Defer a read batch by one microtask so a discarded development mount
    // does not send requests. Afterward, read each lesson at most once.
    void Promise.resolve().then(() => {
      if (!active || check.offline || isTaskOffline() || !check.sessionCurrent()) return;
      // Only keep an ID and completion flag, never the learner code or other
      // fields in the lesson response. Old shared local draft keys are not a
      // source of current-account progress.
      for (const id of check.ids) {
        const pathId = lessonPathId(id);
        if (pathId === null) continue;
        const record = (status: Completion) => {
          if (!active || !check.sessionCurrent() || isTaskOffline()) return;
          setResults(previous => {
            const values = new Map(previous?.check === check ? previous.values : undefined);
            values.set(id, status);
            return { check, values };
          });
        };
        void api.getLesson(pathId).then(response => {
          record(response?.id === id && typeof response.is_completed === "boolean"
            ? response.is_completed ? "completed" : "incomplete"
            : "unknown");
        }).catch(() => record("unknown"));
      }
    });
    return () => { active = false; };
  }, [check]);

  if (!prerequisites.length || !sessionCurrent()) return null;
  const statusFor = (prereq: TaskPrerequisite): TopicStatus => {
    if (offline || lessonPathId(prereq.lesson_id) === null) return "unknown";
    return (results?.check === check ? results.values.get(prereq.lesson_id) : undefined) ?? "checking";
  };
  const statuses = prerequisites.map(statusFor);
  const completed = statuses.filter(status => status === "completed").length;
  const incomplete = statuses.filter(status => status === "incomplete").length;
  const unknown = statuses.filter(status => status === "unknown").length;
  const checking = statuses.some(status => status === "checking");

  return (
    <section aria-label={tr("Пов’язані підготовчі уроки", "Linked prerequisite lessons")} className="space-y-4 rounded-2xl border border-indigo-100 bg-white p-4 sm:p-5 shadow-2xs min-w-0 [overflow-wrap:anywhere]">
      <div className="space-y-2 border-b border-stone-100 pb-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <GraduationCap className="h-5 w-5 shrink-0 text-indigo-600" />
          {tr("Пов’язані підготовчі уроки", "Linked prerequisite lessons")}
        </h3>
        <p role="status" aria-atomic="true" className="text-xs font-medium text-stone-700">
          {tr(`${completed} з ${prerequisites.length} тем: уроки позначено завершеними сервером.`, `${completed} of ${prerequisites.length} topics: linked lessons marked complete by the server.`)}
          {incomplete > 0 && ` ${tr(`Не завершено: ${incomplete}.`, `Not marked complete: ${incomplete}.`)}`}
          {unknown > 0 && ` ${tr(`Не підтверджено: ${unknown}.`, `Unconfirmed: ${unknown}.`)}`}
          {checking && ` ${tr("Перевіряємо інші уроки…", "Checking remaining lessons…")}`}
        </p>
        <p className="text-xs text-stone-600">{tr("Це стан завершення пов’язаних уроків, а не підтвердження знань чи доступу до завдання. Якщо застрягли, перегляньте відповідну тему.", "This describes linked lesson completion, not proof of mastery or task access. If you get stuck, review the relevant topic.")}</p>
        {offline && <p className="text-xs text-amber-900">{tr("Браузер повідомляє про відсутність зв’язку; стан уроків не підтверджено.", "Your browser reports no connection; lesson status is unconfirmed.")}</p>}
        <Button type="button" size="sm" variant="secondary" disabled={offline || !check.ids.length} onClick={() => {
          if (sessionCurrent() && !isTaskOffline()) setRetry(value => value + 1);
        }} className="h-auto min-h-11 max-w-full whitespace-normal py-2">
          {tr("Перевірити стан уроків", "Recheck lesson status")}
        </Button>
      </div>
      <div className="space-y-3">
        {prerequisites.map((prereq, idx) => {
          const status = statuses[idx];
          const pathId = lessonPathId(prereq.lesson_id);
          const label = status === "completed" ? tr("Урок завершено ✓", "Lesson marked complete ✓")
            : status === "incomplete" ? tr("Урок не позначено завершеним", "Lesson not marked complete")
              : status === "checking" ? tr("Перевіряємо…", "Checking…")
                : tr("Завершення не підтверджено", "Completion unconfirmed");
          return (
            <article key={idx} aria-label={prereq.topic} className={`space-y-2 rounded-xl border p-3 text-xs ${status === "completed" ? "border-emerald-200 bg-emerald-50/40" : "border-stone-200 bg-stone-50/80"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="flex items-start gap-2 font-semibold text-stone-900 min-w-0">
                  {status === "completed" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <BookOpen className="h-4 w-4 shrink-0 text-stone-500" />}
                  <span>{prereq.topic}</span>
                </p>
                <span className={`rounded-md border px-2 py-1 font-semibold ${status === "completed" ? "border-emerald-200 bg-emerald-100 text-emerald-800" : status === "incomplete" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-stone-200 bg-white text-stone-700"}`}>{label}</span>
              </div>
              {prereq.what_to_know && <p className="rounded-lg border border-stone-100 bg-white p-2.5 text-stone-700 leading-relaxed"><strong>{tr("Що потрібно знати:", "What to know:")}</strong>{" "}{prereq.what_to_know}</p>}
              {!offline && pathId !== null && <Link href={`/lessons/${pathId}`} prefetch={false} onNavigate={event => {
                if (!sessionCurrent() || isTaskOffline()) event.preventDefault();
                else onNavigate(event);
              }} className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 font-semibold text-indigo-700 hover:bg-indigo-100 focus-visible:ring-2 focus-visible:ring-indigo-500">
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{tr("Урок:", "Lesson:")} {prereq.lesson_title || tr("Перейти до уроку", "Open lesson")}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Link>}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export const TaskPrerequisitesCard = React.memo(TaskPrerequisitesCardComponent);
