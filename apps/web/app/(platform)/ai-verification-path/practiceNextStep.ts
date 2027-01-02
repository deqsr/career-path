import { resolveCourseAccess, type CourseAccessNode, type CourseReference } from "./courseAccess";

export type CourseTaskProgress = "not_started" | "in_progress" | "completed" | "unknown";
type PathAccessNode = Omit<CourseAccessNode, "tasks"> & {
  tasks?: readonly {
    id: string;
    title: string;
    is_unlocked?: boolean;
    status?: unknown;
    target_lesson_id?: unknown;
  }[];
};

type AvailableTask<T> = {
  kind: "task";
  item: T;
  href: string;
  title: string;
  progress: CourseTaskProgress;
};

type Prerequisite<T> = {
  kind: "prerequisite";
  item: T;
  href: string;
  title: string;
};

function taskSource(nodes: readonly PathAccessNode[] | null, item: CourseReference) {
  return nodes?.find(node => node.id === item.module)?.tasks?.find(task => task.id === item.id);
}

/** Progress is a course status, not a mastery or verification measure. */
export function resolveTaskProgress(
  nodes: readonly PathAccessNode[] | null, confirmed: boolean, item: CourseReference,
): CourseTaskProgress {
  if (item.kind !== "task" || resolveCourseAccess(nodes, confirmed, item).status !== "available") return "unknown";
  const status = taskSource(nodes, item)?.status;
  return status === "not_started" || status === "in_progress" || status === "completed" ? status : "unknown";
}

/** All links must pass the unchanged, checked course-access resolver. */
export function summarizePractice<T extends CourseReference>(
  nodes: readonly PathAccessNode[] | null, confirmed: boolean, items: readonly T[],
): {
  counts: Record<CourseTaskProgress, number>;
  available: number;
  unavailable: number;
  next: AvailableTask<T> | Prerequisite<T> | null;
} | null {
  if (!confirmed || !nodes) return null;
  const seen = new Set<string>();
  const tasks = items.filter(item => {
    if (item.kind !== "task") return false;
    const key = JSON.stringify([item.module, item.id]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const counts: Record<CourseTaskProgress, number> = {
    not_started: 0, in_progress: 0, completed: 0, unknown: 0,
  };
  const available: AvailableTask<T>[] = [];
  for (const item of tasks) {
    const access = resolveCourseAccess(nodes, confirmed, item);
    if (access.status !== "available") continue;
    const progress = resolveTaskProgress(nodes, confirmed, item);
    counts[progress]++;
    available.push({ kind: "task", item, href: access.href, title: access.title, progress });
  }
  // Resume current work first, then the next authored pending exercise.
  // Unknown progress can only be offered as an explicitly unknown check.
  let next: AvailableTask<T> | Prerequisite<T> | null =
    available.find(task => task.progress === "in_progress")
    ?? available.find(task => task.progress === "not_started")
    ?? available.find(task => task.progress === "unknown")
    ?? null;
  if (!next) {
    for (const item of tasks) {
      if (resolveCourseAccess(nodes, confirmed, item).status !== "task_locked") continue;
      const target = taskSource(nodes, item)?.target_lesson_id;
      if (typeof target !== "string" || !target) continue;
      const lesson = resolveCourseAccess(nodes, confirmed, {
        module: item.module, kind: "lesson", id: target,
      });
      if (lesson.status !== "available") continue;
      next = { kind: "prerequisite", item, href: lesson.href, title: lesson.title };
      break;
    }
  }
  return { counts, available: available.length, unavailable: tasks.length - available.length, next };
}
