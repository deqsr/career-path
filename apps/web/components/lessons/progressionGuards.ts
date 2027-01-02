/** Preserve learner-owned text and fence runner results to the editor revision. */
export function resolveLessonDraftCode({
  savedUser, savedStarter, officialStarter, referenceSolution, isPassed, isLessonDone,
}: {
  savedUser: unknown; savedStarter: unknown; officialStarter: string; referenceSolution: string;
  isPassed: boolean; isLessonDone: boolean;
}): string {
  if (typeof savedUser === "string") {
    // Only replace an unchanged known previous starter. Unknown provenance
    // (including server-restored drafts) and intentionally empty edits are kept.
    if (!isPassed && typeof savedStarter === "string" && savedUser === savedStarter) {
      return officialStarter;
    }
    return savedUser;
  }
  return (isPassed || isLessonDone) && referenceSolution ? referenceSolution : officialStarter;
}

export function firstIncompleteStep(
  steps: readonly { micro_task?: unknown }[],
  theory: Record<number, boolean>,
  passed: Record<number, boolean>,
): number {
  const first = steps.findIndex((step, index) =>
    !theory[index] || (Boolean(step.micro_task) && !passed[index]));
  return first < 0 ? 0 : first;
}

/** Only one request/save chain owns the editor; invalidation does not start another. */
export class LessonRunFence {
  private revision = 0;
  private active: number | null = null;

  begin(): number | null {
    if (this.active !== null) return null;
    this.active = ++this.revision;
    return this.active;
  }

  invalidate(): void {
    this.revision += 1;
  }

  current(lease: number): boolean {
    return this.active === lease && this.revision === lease;
  }

  busy(): boolean {
    return this.active !== null;
  }

  finish(lease: number): boolean {
    if (this.active !== lease) return false;
    this.active = null;
    return true;
  }
}

/** The completion endpoint acknowledges durable completion explicitly. */
export function hasConfirmedLessonCompletion(value: unknown): boolean {
  return Boolean(value && typeof value === "object" && "status" in value && value.status === "ok"
    && "is_completed" in value && value.is_completed === true);
}
