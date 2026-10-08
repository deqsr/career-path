# Implementation Tasks: Evidence-Based Review System

**Feature**: `002-evidence-based-review-system`
**Branch**: `002-evidence-based-review-system`
**Date**: 2026-10-07

## Phase 1: Setup

- [x] T001 Verify SQLite database schema and add `challenge_type`, `code_starter`, `code_test` columns if not present in `apps/api/app/db/ensure_schema.py`
- [x] T002 Update Pydantic schemas in `apps/api/app/api/schemas/learning.py` to support `challenge_type`, `code_starter`, `code_test`

## Phase 2: Foundational

- [x] T003 Sanitize legacy empty-prompt cards in database (`prompt like 'Повторення матеріалу: #%'` or `prompt is null`) in `apps/api/app/services/card_generator.py`
- [x] T004 Implement completed-lessons guard in `sync_user_cards` so theory cards are only generated for completed lessons (`is_completed == True`) in `apps/api/app/services/card_generator.py`

## Phase 3: User Story 1 - Harmonious Light Theme UI (Priority: P1)

- [x] T005 [P] [US1] Redesign review page canvas, headers, and stat cards to light theme in `apps/web/app/(platform)/reviews/page.tsx`
- [x] T006 [P] [US1] Redesign filter pills and session progress indicators to light theme in `apps/web/app/(platform)/reviews/page.tsx`
- [x] T007 [US1] Redesign `ActiveRecallCard` container, metadata badges, typography, and textarea to light theme in `apps/web/components/review/ActiveRecallCard.tsx`
- [x] T008 [US1] Redesign interactive quiz options and reveal/grade buttons in `apps/web/components/review/ActiveRecallCard.tsx`
- [x] T009 [US1] Redesign `SessionSummary` modal and celebration cards to light theme in `apps/web/components/review/SessionSummary.tsx`

## Phase 4: User Story 2 - Curated Multi-Module Theory Cards (Priority: P1)

- [x] T010 [US2] Enhance theory card generator to extract rich mental models, mechanisms, and code examples from lesson steps in `apps/api/app/services/card_generator.py`
- [x] T011 [US2] Ensure atomic theory cards are generated across all 9 curriculum modules when lessons are completed in `apps/api/app/services/card_generator.py`
- [x] T012 [US2] Ensure legacy cards for `#py-task-calculator` are transformed into rich, descriptive task review cards with problem prompt, criteria, and solution in `apps/api/app/services/card_generator.py`

## Phase 5: User Story 3 - Cognitive Queue Ordering (Priority: P1)

- [x] T013 [US3] Implement strict cognitive ordering (`theory` -> `quiz` -> `interview` -> `practice`/`micro_task`) in `get_review_session` in `apps/api/app/api/routes/review.py`
- [x] T014 [US3] Add ordering and filtering tests in `apps/api/tests/test_card_generator.py`

## Phase 6: User Story 4 - Engaging Practice Repetition & Code Mini-Challenges (Priority: P2)

- [x] T015 [US4] Implement practice challenge formats (Refactor Challenge, Spot & Fix the Bug, Micro-Katana) in `apps/api/app/services/card_generator.py`
- [x] T016 [US4] Add interactive code challenge display (buggy/suboptimal code display, goal, starter code, run/reveal) in `apps/web/components/review/ActiveRecallCard.tsx`
- [x] T017 [US4] Update TypeScript interfaces in `apps/web/lib/types.ts` for challenge fields

## Phase 7: Polish & Verification

- [x] T018 Run backend pytest suite to verify all card generation and spaced repetition tests pass
- [x] T019 Run frontend `npm run build` in `apps/web` to verify TypeScript and Next.js compilation
- [x] T020 Verify end-to-end user experience in browser
