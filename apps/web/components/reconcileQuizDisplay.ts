/** A locale refresh changes prose, not the learner's question order or indices. */
export function reconcileQuizDisplay<T extends { id: string; node_id?: string; options: string[] }>(previous: T[], incoming: T[]): T[] {
  if (!previous.length) return incoming;
  const byId = new Map(incoming.map(q => [q.id, q]));
  return previous.map(q => {
    const next = byId.get(q.id);
    return next && next.node_id === q.node_id && next.options.length === q.options.length ? next : q;
  });
}
