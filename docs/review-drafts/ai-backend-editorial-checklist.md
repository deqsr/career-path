# AI Backend 10–14 — editorial preparation, not approval

The candidate for human review is [ai-backend.yaml](ai-backend.yaml): 15
objectives and 30 items, all still `draft`. The earlier
`apps/api/app/content/review/drafts/ai-backend-10-12.yaml` is a separate
non-runtime supplement for three of the same lessons. Do **not** append both
sets by default: each proposes three objectives per lesson 10–12, so combining
them unchanged would produce six per lesson, above the canonical validator's
3–5 limit. Reconcile those alternatives explicitly if the editorial lead wants
to use the older material.

## Concrete issues addressed in the candidate

- **Answer-position cue:** all 15 choice questions previously placed the correct
  answer first. The daily/practice review snapshot currently preserves authored
  option order (`apps/api/app/services/review_session.py`) and the recall input
  renders it in order (`apps/web/components/review/RecallInput.tsx`). The revised
  draft has five first, five second, and five third correct positions, one of each
  per lesson. Item/option IDs, correct-option IDs, and draft status are unchanged.
  Balance alone does not establish item quality or learner mastery.
- **Lesson 10, `ai-10-check-limits-a`:** “checked five examples” did not establish
  five passing outcomes, although the keyed answer asserted that. The scenario
  now explicitly supplies the five matching outcomes and still excludes HTTP.
  Compare the step “Передача результату на рев'ю”; the other variant
  `ai-10-check-limits-b` deliberately does *not* supply outcomes.
- **Lesson 11, `ai-11-context-evidence-b`:** the key excluded an approved private
  entry based on the lesson's synthetic-only toy rule, which the question had not
  restated. The prompt now specifies relevant, synthetic, explicitly approved
  records for commit C before asking for the omitted items. Compare “Що
  передавати моделі як контекст”. This is not a general real-data sharing rule.
- **Lesson 11, `ai-11-model-constraints-b`:** both earlier variants only
  exercised eligibility (one candidate or none). The canonical micro-task
  under “Модель обирають під задачу, а не за брендом” also specifies inclusive
  cost/latency limits and the `(cost, latency, name)` ordering. This proposed
  correction keeps the no-candidate case and adds a multi-candidate scenario:
  budget 4/deadline 3 allows A, B, E, Z; A wins over faster-but-pricier Z,
  slower equal-cost E, and equal-cost/equal-latency B by name. Lowering the
  budget to 2 permits none. The item and rubric criterion IDs remain unchanged;
  the scenarios are fictional, not actual model benchmarks. Human editorial
  review of the revised question and grading criteria is still required.
- **Lesson 12, `ai-12-repro-regression-a/b`:** “same input” could mean new equal
  list objects and hide a repeated in-place mutation. The choice key and
  short-answer prompt now require reusing the same object without restoring it;
  the choice asks for the before/after snapshots and both results. Compare
  “Перевір виправлення і старий контракт”.
- **Lesson 14, `ai-14-client-compatibility-a`:** the two clients were described
  but the required two-field response was implicit. The prompt now explicitly
  requires both fields and their relation. Compare “Зберігай старе
  представлення у відповіді”.

## Independent editorial work still pending

Check the full source lesson, prompt, reference answer, and each criterion for
all 30 items. In particular:

| Lesson | Editorial focus |
| --- | --- |
| 10 | Exact contract inputs/outputs and observed-versus-unrun check claims. |
| 11 | Eligibility, cost/time boundaries, allowed synthetic context, and precise handoff limits. |
| 12 | Minimal reproduction, shared-object identity, mutation, and controlled hypotheses. |
| 13 | Exact-version release checks, matched metric conditions and verified rollback requirements. Confirm `NOT_RUN` is never treated as `PASS`, and measurable comparisons never imply actual release permission. |
| 14 | Explicit false/missing/conflict cases, strict types, and additions versus removing a field used by old clients. |

Re-run the existing read-only structural check:

```sh
python scripts/inspect_review_drafts.py --module ai-backend
```

The new correct-answer-position summary is an editorial clue, not a publication
gate or evidence of mastery. The full answer/rubric review and independent
human decision remain required. No requested repair in this document publishes
an item, updates runtime content, or asserts a completed review.
