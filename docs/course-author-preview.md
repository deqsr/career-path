# Course author structural preview

From the repository root, using the existing API Python environment (PyYAML):

```sh
cd apps/api
uv run python ../../scripts/course_author_preview.py --summary-only
uv run python ../../scripts/course_author_preview.py --module web-api
```

The preview lists actual canonical modules, lesson titles and step counts, task titles and target lesson links, and the canonical review bank's recorded publication statuses. `--module` filters only the displayed preview; all modules are checked so prerequisite links remain resolvable.

A nonzero exit means a structural blocker. The checker catches malformed YAML, duplicate mapping keys/IDs/sequences, missing references, cyclic module prerequisites, invalid quiz answers and malformed review relationships/status. Warnings are informational. No files, database, learner accounts, code execution, AI providers or approval states are changed. Only the fixed canonical YAML directories are scanned; nested editorial drafts and translated supplements are excluded.

This is a first structural authoring check, not a complete schema or content-quality certification. Use `scripts/validate_review_content.py` for the full review catalog validation, `scripts/report_review_drafts.py` for review supplements and `scripts/review_translation_preview.py` for translation review. Human review is still required before publication.

The isolated regression fixtures can be run with:

```sh
cd apps/api
uv run python ../../scripts/test_course_author_preview.py
```


## Small translation review batches

For bundled lesson translations, review a bounded group of pending records rather
than printing prose for every translated lesson:

```sh
cd apps/api
uv run python ../../scripts/review_translation_preview.py --review-batch 5 --show-prose
# Use the exact cursor printed at the end of your previous batch:
uv run python ../../scripts/review_translation_preview.py --review-batch 5 --after ai-backend/lesson-ai-5 --show-prose
```

Choose 1–20 records and optionally add `--module` to constrain the source scope.
Batches use sorted module slugs and canonical lesson order. They include records
whose marker is not reviewed or that require a structural re-check. All lessons
in the selected scope still count toward status totals, warnings and the exit
code, including records outside the prose batch. A cursor names a canonical
lesson, so changing its translation marker does not shift the continuation; if
a source record disappears, restart without the cursor. Omit `--show-prose` for
the short queue. The existing exact `--lesson`, task, quiz, interview and
module-metadata preview modes remain separate. The preview never approves or
updates a translation; human source review is still required.


### Locate canonical field mismatches

When a bundled lesson translation changes a non-prose field, the preview now
reports the affected field paths and reason (missing/extra field, value, type,
or list length). For example, `lesson.sequence (type differs: int → bool)`
identifies a change that ordinary Python equality could miss, and
`step[1].micro_task.expected[0]` identifies a nested exercise value. Step numbers
are one-based; nested list indices are zero-based. Only paths are shown (up to
eight per mismatching lesson/step group), not code or exercise values. Invalid
or unusually deep records are flagged for manual inspection; these remain
structural warnings and do not change translation review markers.
