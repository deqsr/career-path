import { expect, test } from "@playwright/test";
import { currentDeparture, decideDeparture, type DepartureAction } from "../components/review/departureGuard";

const draft = { stepId: "step-a", hasAnswer: true, busy: false, offline: false };

for (const action of ["skip", "dont_remember"] as const satisfies readonly DepartureAction[]) {
  test(`a nonempty answer needs explicit confirmation before ${action}`, () => {
    const prompted = decideDeparture(null, draft, { kind: "request", action });
    expect(prompted).toEqual({ pending: { stepId: "step-a", action }, dispatch: null });
    expect(decideDeparture(prompted.pending, draft, { kind: "request", action })).toEqual(prompted);
    expect(decideDeparture(prompted.pending, draft, { kind: "confirm" })).toEqual({ pending: null, dispatch: action });
    expect(decideDeparture(null, draft, { kind: "confirm" })).toEqual({ pending: null, dispatch: null });
  });

  test(`cancel or edit never dispatches ${action}; empty answer can leave directly`, () => {
    const pending = decideDeparture(null, draft, { kind: "request", action }).pending;
    const cleared = decideDeparture(pending, draft, { kind: "clear" });
    expect(cleared).toEqual({ pending: null, dispatch: null });
    expect(decideDeparture(cleared.pending, draft, { kind: "confirm" }).dispatch).toBeNull();
    expect(decideDeparture(null, { ...draft, hasAnswer: false }, { kind: "request", action })).toEqual({
      pending: null, dispatch: action,
    });
  });
}

test("busy, offline or a different step prevents a pending action from dispatching", () => {
  const pending = { stepId: "step-a", action: "skip" } as const;
  for (const context of [{ ...draft, busy: true }, { ...draft, offline: true }]) {
    expect(decideDeparture(null, context, { kind: "request", action: "skip" }).dispatch).toBeNull();
    expect(decideDeparture(pending, context, { kind: "confirm" }).dispatch).toBeNull();
  }
  expect(currentDeparture(pending, "step-b")).toBeNull();
  expect(decideDeparture(pending, { ...draft, stepId: "step-b" }, { kind: "confirm" }).dispatch).toBeNull();
});
