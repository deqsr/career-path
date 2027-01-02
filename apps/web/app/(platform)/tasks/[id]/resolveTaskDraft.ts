/** Resolve only account-scoped drafts supplied by the caller. Never discard a
 * local edit merely because a starter template or server submission changed. */
export function resolveTaskDraft(input: {
  starter: string;
  completed: boolean;
  submitted?: string | null;
  solution?: string | null;
  savedCode: string | null;
  savedStarter: string | null;
}): { code: string; retainedLocal: boolean } {
  const { starter, completed, submitted, solution, savedCode, savedStarter } = input;
  const baseline = completed ? submitted ?? solution ?? starter : starter;
  // Missing historical starter metadata is not proof that the draft is pristine.
  // An empty saved buffer is also an intentional local edit.
  const custom = savedCode !== null && savedCode !== (savedStarter ?? starter);
  if (custom) {
    return { code: savedCode, retainedLocal: (savedStarter !== starter || (completed && savedCode !== baseline)) };
  }
  return { code: baseline, retainedLocal: false };
}
