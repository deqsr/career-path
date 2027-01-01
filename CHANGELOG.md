# Changelog

Format based on [Keep a Changelog](https://keepachangelog.com/). The project is in
alpha; minor versions may contain breaking changes.

## [Unreleased]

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
