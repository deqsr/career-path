import { expect, test } from "@playwright/test";
import { validateProfileCoachingPreview } from "../app/(platform)/profile/ProfileCoachingPreviewCard";

test("coaching preview accepts only exact bounded metadata receipts", () => {
  const valid = { retention_enabled: true, evidence_count: 3, snapshot: true,
    coaching_metadata: { ref: "E1", topic: "Topic", verdict: "partial", criteria: ["core=met", "дія=partial"] } };
  expect(validateProfileCoachingPreview(valid)).toEqual(valid);
  for (const enabled of [true, false]) {
    const empty = { retention_enabled: enabled, evidence_count: 0, snapshot: true, coaching_metadata: null };
    expect(validateProfileCoachingPreview(empty)).toEqual(empty);
  }
  for (const changed of [
    { snapshot: false }, { evidence_count: 999 }, { evidence_count: -1 }, { evidence_count: 1.5 },
    { retention_enabled: false }, { coaching_metadata: null }, { answer: "unexpected" },
    { coaching_metadata: { ...valid.coaching_metadata, attempt_id: "unexpected" } },
    { coaching_metadata: { ...valid.coaching_metadata, answer: "unexpected" } },
    { coaching_metadata: { ...valid.coaching_metadata, ref: "E2" } },
    { coaching_metadata: { ...valid.coaching_metadata, verdict: "unknown" } },
    { coaching_metadata: { ...valid.coaching_metadata, criteria: ["raw text"] } },
    { coaching_metadata: { ...valid.coaching_metadata, criteria: Array(9).fill("core=met") } },
  ]) expect(validateProfileCoachingPreview({ ...valid, ...changed })).toBe(null);
});
