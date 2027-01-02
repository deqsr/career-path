"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { TaskDetail } from "@/lib/types";
import { isTaskOffline } from "@/components/tasks/connection";

type Statement = { title: string; brief: string };
type LocaleResult = {
  task: TaskDetail;
  status: "loading" | "reviewed" | "source" | "unavailable";
  statement?: Statement;
};

export function reviewedStatement(
  canonical: TaskDetail,
  response: TaskDetail & { task_text_locale?: string },
): Statement | null {
  // A locale read is not an authoritative task/progress refresh.
  if (
    response.id !== canonical.id ||
    response.node_id !== canonical.node_id ||
    response.task_text_locale !== "en" ||
    typeof response.title !== "string" || !response.title.trim() ||
    typeof response.brief !== "string" || !response.brief.trim() ||
    response.starter_code !== canonical.starter_code ||
    response.task_kind !== canonical.task_kind ||
    response.target_lesson_id !== canonical.target_lesson_id ||
    JSON.stringify(response.acceptance_criteria) !== JSON.stringify(canonical.acceptance_criteria) ||
    JSON.stringify(response.prerequisites) !== JSON.stringify(canonical.prerequisites)
  ) return null;
  return { title: response.title, brief: response.brief };
}

export function useTaskStatement(
  task: TaskDetail | null,
  locale: "uk" | "en",
  sessionCurrent: () => boolean,
) {
  const [result, setResult] = useState<LocaleResult | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!task || locale !== "en" || !sessionCurrent()) return;
    let active = true;
    if (isTaskOffline()) {
      setResult(previous => previous?.task === task && previous.status === "reviewed"
        ? previous : { task, status: "unavailable" });
      return;
    }
    setResult({ task, status: "loading" });
    api.getTask(task.id, "en").then(response => {
      if (!active || !sessionCurrent()) return;
      const statement = reviewedStatement(task, response);
      setResult(statement
        ? { task, status: "reviewed", statement }
        : { task, status: "source" });
    }).catch(() => {
      if (active && sessionCurrent()) setResult({ task, status: "unavailable" });
    });
    return () => { active = false; };
  }, [task, locale, sessionCurrent, retry]);

  // A previous account, task, or canonical snapshot must never supply display text.
  const current = locale === "en" && result?.task === task && sessionCurrent() ? result : null;
  const statement = current?.status === "reviewed" ? current.statement : undefined;
  return {
    title: statement?.title ?? task?.title ?? "",
    brief: statement?.brief ?? task?.brief ?? "",
    actualLocale: statement ? "en" : "uk",
    status: current?.status ?? "source",
    retryStatement: () => {
      if (sessionCurrent() && !isTaskOffline()) setRetry(value => value + 1);
    },
  };
}
