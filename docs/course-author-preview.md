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
