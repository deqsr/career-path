# Localized lesson text

The lesson detail endpoint accepts an optional `?locale=en`. Without it, the
existing source response is unchanged. With it, inspect `lesson_text_locale`:
`uk` means source text was returned. Locale directories use lowercase tags
(`en`, `pt-br`). This first slice localizes lesson prose only; task content,
code samples, exercises, assessment rules and user progress stay canonical.

1. Copy `apps/api/app/content/modules/<module>.yaml` to
   `apps/api/app/content/modules/<locale>/<module>.yaml`.
2. Retain module and lesson IDs, lesson order, and step order/count. Add
   `translation_status: draft` **on each translated lesson**. Translate its
   title, outcome, step titles and step content. If present, translate its
   standalone `content_markdown` too. Do not use the translation to change code,
   exercise behavior or grading.
3. Have a human check the exact source and translated lesson. From the repository
   root, use the read-only preview with your actual locale, module and lesson IDs:

   ```sh
   python scripts/review_translation_preview.py --locale en --module ai-backend --lesson lesson-ai-1
   ```

   Keep the exact `Review receipt` SHA-256 with the human's review comment in
   the pull request (and identify locale/module/lesson). It binds both the
   canonical source and the candidate translation, including the lesson and
   ordered step records. Before applying the human's approval, recheck:

   ```sh
   python scripts/review_translation_preview.py --locale en --module ai-backend --lesson lesson-ai-1 --expect-review-receipt "$REVIEW_RECEIPT"
   ```

   Use the actual receipt recorded during human review, not a freshly generated
   one. A nonzero exit means the exact candidate or source no longer matches,
   is missing, or has structural issues: resolve them and request re-review.
   Approval marker and recorded source fingerprint changes alone do not change
   the receipt, so the same command also works after recording the approval.
   YAML formatting and mapping-key order do not affect it; content, type and list
   order changes do. The receipt is read-only editorial comparison, not proof
   of human approval, and must **not** be added as a YAML or runtime field.

   Record the `Current source_record_sha256` displayed for the source the human
   actually reviewed in the translated lesson's `source_record_sha256`, then set
   only that lesson to `translation_status: reviewed`. A fingerprint alone is not
   approval. Never mark generated drafts as reviewed. If source prose, exercise
   fields, step order or translated text changes, return the affected lesson to
   draft until a human checks the changed record; remove the obsolete fingerprint
   rather than refreshing it without review.
4. Run `python scripts/validate_translations.py`. This checks every bundled locale
   file for malformed/ambiguous YAML, lesson/step structure, canonical non-prose
   fields, and missing or stale fingerprints on reviewed lessons (or any lesson
   carrying a fingerprint). A zero exit is structural readiness only, not proof
   of editorial approval or of runtime eligibility against the live database.
   Restart the API after deploying content (loaded locale files are cached).
   Request the lesson with and without the locale to compare the two reads;
   verify that `lesson_text_locale` matches the requested reviewed translation.

Missing, draft, structurally incompatible or malformed translations fall back
to the source lesson as a whole. Source DB content is never rewritten.
No production translation is marked reviewed by this change.

## Module metadata

The existing `GET /modules/{node_id}` endpoint also accepts an optional
`?locale=en`. With no locale parameter the response is unchanged. With a
locale, `module_text_locale` identifies the actual language of the returned
module title and summary; `uk` indicates canonical source fallback.

To author the module heading and summary, translate the top-level `title` and
`summary` in the locale module YAML and set the **top-level**
`module_translation_status: draft`. Only after a human checks both fields
against the current canonical module may that status become `reviewed`.
A missing status, any other status, mismatched module identity, sequence or
prerequisites, or invalid/empty required text falls back as a whole. Lesson
review status does not approve module-level text and vice versa. Existing
drafts without the top-level status remain unserved.

This does not localize the roadmap list, module lesson list, market relevance,
tasks, exercises or quizzes. IDs, order, prerequisites, unlock state and
progress remain canonical. The locale indicator applies only to the two
metadata fields, not the entire response.

## Task title and statement

`GET /tasks/{task_id}?locale=en` optionally returns reviewed translations of
the task `title` and `brief` fields. With no locale parameter the same
canonical response is returned as before. In opt-in responses,
`task_text_locale` is the actual language of those two fields (`uk` is
canonical fallback). It does not describe hints, criteria, solution text,
lesson links or neighboring task titles.

In the existing locale module YAML, retain the complete ordered `tasks`
list and every task field except the translated `title` and `brief`; add
`task_translation_status: draft` on the translated task row. A separate
human review must compare the translated statement against the source and its
canonical acceptance criteria and exercise behavior before marking that row
`reviewed`. Module/lesson review does not approve any task statement. No
existing translations are promoted by this feature. Re-review if source task
text, criteria, code, or other authored fields change.

The loader checks canonical module and ordered task identities, rejects
duplicate task IDs and changed non-prose task fields, checks the source
statement and key canonical task fields against the currently served database
task, and falls back to source if anything is missing, unreviewed or
inconsistent. Source-only authored grading, tests, starter/solution code,
prerequisites, hints, progress and all submission-review routes are unchanged.
Existing locale drafts without a task review marker are not served.
