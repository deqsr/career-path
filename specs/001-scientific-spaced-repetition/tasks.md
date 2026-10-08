# Tasks: Scientific Spaced Repetition & Multi-Modal Memory Cards

**Feature**: `001-scientific-spaced-repetition`  
**Plan**: [plan.md](file:///c:/Users/daniil/Desktop/123/career-path/specs/001-scientific-spaced-repetition/plan.md)  
**Spec**: [spec.md](file:///c:/Users/daniil/Desktop/123/career-path/specs/001-scientific-spaced-repetition/spec.md)

---

## Phase 1: Setup & Data Foundation

**Purpose**: Database models, migrations, and Pydantic schemas

- [x] T001 [P] Update `ReviewCard` and define `ReviewLog` in `apps/api/app/db/models.py`
- [x] T002 Update `apps/api/app/db/ensure_schema.py` with idempotent SQLite migrations for `review_cards` and `review_logs`
- [x] T003 [P] Update request and response schemas in `apps/api/app/api/schemas/learning.py`

---

## Phase 2: Core Cognitive Services & Test-First Verification (TDD)

**Purpose**: Test suite and algorithmic implementation of 4-tier scheduler and card generator

- [x] T004 [P] Create comprehensive test suite in `apps/api/tests/test_spaced_repetition.py` (verify tests fail initially)
- [x] T005 Implement 4-tier scheduling service in `apps/api/app/services/spaced_repetition.py` with in-session relearning calculations
- [x] T006 Implement multi-source card synthesis in `apps/api/app/services/card_generator.py` (extracting theory concepts, quiz questions, micro-tasks, and interview points)
- [x] T007 Run `pytest apps/api/tests/test_spaced_repetition.py` and ensure all service tests pass

---

## Phase 3: Backend API Endpoints (US1 & US2)

**Purpose**: REST API endpoints for review sessions, submissions, manual/auto sync, and analytics

- [x] T008 Rebuild `apps/api/app/api/routes/review.py` (`/session`, `/submit`, `/sync`, `/stats`) using the new scheduler and card generator
- [x] T009 [P] Hook auto-sync of cards on lesson completion in `apps/api/app/api/routes/lessons.py`
- [x] T010 [P] Hook auto-sync of cards on quiz submission in `apps/api/app/api/routes/assessment.py`
- [x] T011 [P] Ensure task completion hook in `apps/api/app/api/routes/tasks.py` calls card generator
- [x] T012 Run API integration tests in `apps/api/tests/test_spaced_repetition.py`

---

## Phase 4: Frontend Active Retrieval UI (US1, US2, US3, US4)

**Purpose**: Next.js client redesign with 2-stage active recall, 4-button grading, scratchpad, and topic filtering

- [x] T013 [P] Update TypeScript interfaces in `apps/web/lib/types.ts` (`ReviewCard`, `ReviewSubmitInput`, `ReviewSessionResponse`, `ReviewStats`)
- [x] T014 [P] Update API client methods in `apps/web/lib/api.ts` (`getReviewSession`, `submitReview`, `syncReviewCards`, `getReviewStats`)
- [x] T015 Create `ActiveRecallCard.tsx` in `apps/web/components/review/ActiveRecallCard.tsx` with scratchpad, quiz options, reference answer reveal, and rubric breakdown
- [x] T016 Create `SessionSummary.tsx` in `apps/web/components/review/SessionSummary.tsx` for completion breakdown, retention metrics, and XP animations
- [x] T017 Rebuild `apps/web/app/(platform)/reviews/page.tsx` integrating session queues, in-session relearning of "Again" cards, module filters, and keyboard shortcuts (`1-4`, `Space`)

---

## Phase 5: Verification & Polish

**Purpose**: End-to-end verification, type checks, and documentation alignment

- [x] T018 Run `pytest apps/api/tests/test_spaced_repetition.py` and existing test suite (31/31 passed)
- [x] T019 Run frontend lint/typecheck (`next build` compiled cleanly)
- [x] T020 Verify manual flow against `specs/001-scientific-spaced-repetition/quickstart.md`
