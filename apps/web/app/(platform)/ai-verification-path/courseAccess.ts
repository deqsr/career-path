/** A single checked roadmap response is the only source of course links. */
export type CourseReference = { module: string; kind: "lesson" | "task"; id: string };
type Source = { id: string; title: string };
export type CourseAccessNode = {
  id: string;
  unlocked: boolean;
  lessons?: readonly Source[];
  tasks?: readonly (Source & { is_unlocked?: boolean })[];
};

export type CourseAccess =
  | { status: "available"; title: string; href: string }
  | { status: "task_locked" | "task_unknown"; href: string }
  | { status: "unknown" | "module_locked" | "missing" };

export function resolveCourseAccess(
  nodes: readonly CourseAccessNode[] | null,
  confirmed: boolean,
  item: CourseReference,
): CourseAccess {
  if (!confirmed || !nodes) return { status: "unknown" };
  const node = nodes.find(candidate => candidate.id === item.module);
  if (!node) return { status: "missing" };
  if (node.unlocked !== true) return { status: "module_locked" };
  if (item.kind === "lesson") {
    const lesson = node.lessons?.find(candidate => candidate.id === item.id);
    return lesson ? { status: "available", title: lesson.title, href: `/lessons/${encodeURIComponent(item.id)}` } : { status: "missing" };
  }
  const task = node.tasks?.find(candidate => candidate.id === item.id);
  if (!task) return { status: "missing" };
  if (task.is_unlocked !== true) {
    return {
      status: task.is_unlocked === false ? "task_locked" : "task_unknown",
      href: `/modules/${encodeURIComponent(item.module)}`,
    };
  }
  return { status: "available", title: task.title, href: `/tasks/${encodeURIComponent(item.id)}` };
}
