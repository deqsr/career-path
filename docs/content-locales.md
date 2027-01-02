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
3. Have a human check the lesson against its source, then set only that lesson
   to `translation_status: reviewed`. Never mark generated drafts as reviewed.
   If source meaning or step order changes, return the affected lesson to draft
   until checked again.
4. Run `python scripts/validate_translations.py` to verify module/lesson structure.
   Restart the API after deploying content (loaded locale files are cached).
   Request the lesson with and without the locale to compare the two reads.

Missing, draft, structurally incompatible or malformed translations fall back
to the source lesson as a whole. Source DB content is never rewritten.
No production translation is marked reviewed by this change.
