import { expect, test } from "@playwright/test";
import { matchesAuthoredRubric } from "../app/(platform)/settings/PastedModelReview";

test("benchmark results confirm exact authored rubric and consistent counts", () => {
  const rubric = [{ id: "line", description: "Line" }, { id: "boundary", description: "Boundary" }];
  const valid = { case_id: "case", checks: [{ ...rubric[0], met: true }, { ...rubric[1], met: false }],
    check_count: 2, met_count: 1, executed: false };
  expect(matchesAuthoredRubric(valid, "case", rubric)).toBe(true);
  for (const changed of [
    { case_id: "other" }, { executed: true }, { check_count: 999 }, { met_count: 999 },
    { checks: [null, valid.checks[1]] },
    { checks: [{ ...valid.checks[0], id: "wrong" }, valid.checks[1]] },
    { checks: [{ ...valid.checks[0], description: "wrong" }, valid.checks[1]] },
    { checks: [{ ...valid.checks[0], met: "yes" }, valid.checks[1]] },
    { checks: [...valid.checks].reverse() },
  ]) expect(matchesAuthoredRubric({ ...valid, ...changed }, "case", rubric)).toBe(false);
  expect(matchesAuthoredRubric(null, "case", rubric)).toBe(false);
  expect(matchesAuthoredRubric(valid, "case", [])).toBe(false);
});
