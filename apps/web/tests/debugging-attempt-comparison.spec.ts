import { expect, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cases, casesEn, type Case } from "../app/(platform)/debugging-lab/cases";
import { DebuggingAttemptComparison, type DebuggingTrial } from "../app/(platform)/debugging-lab/DebuggingAttemptComparison";

function trial(scenario: Case, causeId: string, experimentId: string): DebuggingTrial {
  return { caseId: scenario.id, causeId, experimentId };
}

function render(scenario: Case, previous: DebuggingTrial, current: DebuggingTrial, english: boolean) {
  return renderToStaticMarkup(createElement(DebuggingAttemptComparison, { scenario, previous, current, english }));
}

function escaped(text: string) {
  return renderToStaticMarkup(createElement("span", null, text)).slice(6, -7);
}

function articles(markup: string) {
  return markup.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
}

test("debugging comparison reports each selected authored outcome and clearly labels the reference", () => {
  for (const [localizedCases, english] of [[casesEn, true], [cases, false]] as const) {
    for (const scenario of localizedCases) {
      const [weakFirst, weakSecond] = scenario.experiments.filter(item => item.id !== scenario.correctExperiment);
      const strongest = scenario.experiments.find(item => item.id === scenario.correctExperiment)!;
      const previous = trial(scenario, scenario.causes[0].id, weakFirst.id);
      const current = trial(scenario, scenario.causes[1].id, weakSecond.id);
      const markup = render(scenario, previous, current, english);
      const cards = articles(markup);
      expect(cards).toHaveLength(2);
      expect(cards[0]).toContain(escaped(weakFirst.observation));
      expect(cards[1]).toContain(escaped(weakSecond.observation));
      expect(cards[0]).not.toContain(escaped(strongest.observation));
      expect(cards[1]).not.toContain(escaped(strongest.observation));
      expect(markup).toContain(escaped(strongest.observation));
      expect(markup).toContain(english ? "Authored reference experiment (not your selected test)" : "Навчальний еталонний експеримент (не твій вибір)");
      expect(markup).toContain(english ? "Both choices changed." : "Обидва вибори змінилися.");
      expect(markup).toContain(english ? "No code ran; this is not verified mastery" : "Код не виконувався; це не підтвердження майстерності");
      for (const [earlier, later] of [[previous, { ...current, experimentId: strongest.id }], [{ ...previous, experimentId: strongest.id }, current]]) {
        const compared = render(scenario, earlier, later, english);
        expect(compared).not.toContain(english ? "Authored reference experiment" : "Навчальний еталонний експеримент");
      }
    }
  }
});

test("repeated fixed outcomes and single-choice changes make distinct evidence caveats", () => {
  const scenario = casesEn[0];
  const previous = trial(scenario, "db", "status");
  const repeated = render(scenario, previous, previous, true);
  expect(repeated).toContain("Repeating the same fixed outcome is not independent evidence.");
  const changedCause = render(scenario, previous, trial(scenario, "await", "status"), true);
  expect(changedCause).toContain("a new hypothesis alone is not new evidence.");
  expect(articles(changedCause).every(card => card.includes(scenario.experiments[0].observation))).toBe(true);
  const changedExperiment = render(scenario, previous, trial(scenario, "db", "compare"), true);
  expect(changedExperiment).toContain("The hypothesis stayed the same.");
  expect(articles(changedExperiment)[1]).toContain(scenario.experiments[1].observation);
});

test("comparison renders nothing for a foreign case or invalid authored choices", () => {
  const scenario = casesEn[0];
  const valid = trial(scenario, "await", "compare");
  for (const invalid of [
    { ...valid, caseId: casesEn[1].id },
    { ...valid, causeId: "unknown" },
    { ...valid, experimentId: "unknown" },
  ]) {
    expect(render(scenario, invalid, valid, true)).toBe("");
    expect(render(scenario, valid, invalid, true)).toBe("");
  }
});
