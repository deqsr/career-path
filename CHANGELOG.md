# Changelog

Format based on [Keep a Changelog](https://keepachangelog.com/). The project is in
alpha; minor versions may contain breaking changes.

## [Unreleased]

### Added
- Try the public code-review demo before registering. Either outcome leads to
  optional, authored change-impact practice after signup, with no model key
  needed; ordinary signup remains curriculum-first.
- AI-first practice includes the AI Workbench, Debugging Lab with side-by-side
  authored attempt comparisons, review-readiness and agent-planning tools, and
  a curated AI verification path for specification, review and testing.
- New private, explicit handoffs include a compact Workbench checklist, verified
  runner-response metadata, and a question-first study sheet from published
  note recall. Optional content stays under the learner's control.
- Reproducible private release checks and local-preview guidance, plus a
  [7/21-day retention pilot runbook](docs/retention-pilot.md) for a future cohort.

### Changed
- The dashboard and AI verification path guide learners toward accessible
  practice using confirmed prerequisites and progress; lesson navigation
  resumes at the next unfinished requirement, including on mobile.
- Evidence views distinguish independent attempts, assisted answers,
  self-checks, transfer, delayed recall and unavailable verification.
  Completion, manual checklist marks and AI guidance do not prove mastery.
- Ukrainian and English navigation are available across core learning surfaces;
  authored content uses the source-language fallback when a reviewed
  translation is unavailable. Model settings distinguish applied values from
  unsaved edits and remain optional for provider-free practice.

### Fixed
- Review sessions ask before discarding an entered answer. Interview drafts
  can be recovered across filters without starting a new timer or revealing
  the reference.
- Task editors preserve unsaved code during browser-storage failures and
  provide explicit recovery; local draft access stays account-scoped.
- Removed a case-sensitive TypeScript module naming conflict affecting macOS
  and added a preflight regression check.

These changes are part of the local alpha, not an announced deployment.
Learner-pilot validation and editorial review of English course translations
remain pending.

## [0.2.0-alpha] - 2027-01-02

### Added
- `GET /analytics/learner-model`: per-objective independent accuracy (first slice of #3).
- Typed i18n dictionary and an English registration page (first slice of #1).
- Validator for translated curriculum files (first slice of #2).
- Self-hosting guide, AI coding assistants guide, `AGENTS.md`.

### Changed
- The profile progress report is labelled as rule-based instead of AI.

### Fixed
- Personal email removed from the login page.
- Docker images no longer include local `.env` files or databases.

### Added
- English README, roadmap, code of conduct, contributing and security guides.
- MIT license.

### Fixed
- `/auth/restore-dev-session` now works only in local demo mode and no longer
  hardcodes an account.
- The production config rejects the public default `JWT_SECRET`.
- React hook-order bugs in lesson and task cards; review answer timing now
  resets per card; client IDs no longer collide within one millisecond.

### Security
- Upgraded Next.js to 16.5.3 (GHSA-vcvr-r3jv-pc5j and related advisories).
- The local SQLite database is no longer tracked in Git.

## [0.1.0-alpha] - 2026-10-28

First working version of the full loop: curriculum, lesson viewer, task workspace
with sandbox, AI mentor with RAG, evidence-based review workflow (spec 003),
quizzes, notes, interview prep and readiness analytics.
