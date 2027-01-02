/** Pure decision for leaving an answer; callbacks stay in the component. */
export type DepartureAction = "skip" | "dont_remember";
export type PendingDeparture = { stepId: string; action: DepartureAction };
type Event = { kind: "request"; action: DepartureAction } | { kind: "confirm" } | { kind: "clear" };
type Context = { stepId: string; hasAnswer: boolean; busy: boolean; offline: boolean };

export function currentDeparture(pending: PendingDeparture | null, stepId: string): DepartureAction | null {
  return pending?.stepId === stepId ? pending.action : null;
}

export function decideDeparture(pending: PendingDeparture | null, context: Context, event: Event): {
  pending: PendingDeparture | null;
  dispatch: DepartureAction | null;
} {
  if (event.kind === "clear") return { pending: null, dispatch: null };
  const departure = currentDeparture(pending, context.stepId);
  if (context.busy || context.offline) return { pending, dispatch: null };
  if (event.kind === "confirm") return departure ? { pending: null, dispatch: departure } : { pending, dispatch: null };
  if (departure) return { pending, dispatch: null };
  return context.hasAnswer
    ? { pending: { stepId: context.stepId, action: event.action }, dispatch: null }
    : { pending, dispatch: event.action };
}
