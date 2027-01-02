type Visit = {
  simulators: Readonly<Record<string, unknown>>;
  revealed: Readonly<Record<string, boolean>>;
  drafts: Readonly<Record<string, string>>;
};

/**
 * Questions unpractised and unrevealed in the currently mounted bank.
 * A hidden previously revealed answer is still seen. Do not select a saved
 * draft for a blind round, and never consider items outside the loaded filter.
 */
export function unseenQuestionIds(
  filtered: ReadonlyArray<{ id: string }>,
  visit: Visit,
): string[] {
  return Array.from(new Set(filtered.map(q => q.id).filter(id =>
    !Object.hasOwn(visit.simulators, id)
    && !Object.hasOwn(visit.revealed, id)
    && !Object.hasOwn(visit.drafts, id),
  )));
}

export function chooseBlindQuestion(ids: readonly string[], random = Math.random): string | null {
  return ids.length ? ids[Math.floor(random() * ids.length)] ?? null : null;
}
