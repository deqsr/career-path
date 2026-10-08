# Implementation Plan: Evidence-Based Review System & Engaging Practice

**Feature**: `002-evidence-based-review-system`
**Branch**: `002-evidence-based-review-system`
**Date**: 2026-10-07

## Technical Context

- **Backend**: FastAPI (Python 3.12+ / 3.14 compatible), async SQLAlchemy with SQLite (`career.db`), Pydantic v2.
- **Frontend**: Next.js 16 (App Router), React 19, Tailwind CSS, Lucide icons, Markdown rendering.
- **Cognitive Framework**: Active Recall, Spaced Repetition (SM-2 / Leitner), Desirable Difficulties, Code Refactoring, Debugging (Spot the Bug).
- **Core Files Involved**:
  - `apps/api/app/services/card_generator.py` (Curated theory extraction, practice challenge generation, completed lesson filtering)
  - `apps/api/app/api/routes/review.py` (Cognitive ordering: theory -> quiz -> interview -> practice; legacy card migration)
  - `apps/api/app/api/schemas/learning.py` (Pydantic schemas for cards and session)
  - `apps/api/app/db/ensure_schema.py` (Schema migration and columns)
  - `apps/web/app/(platform)/reviews/page.tsx` (Light theme UI, stats, filters, session progression)
  - `apps/web/components/review/ActiveRecallCard.tsx` (Light theme card UI, interactive options, practice challenge rendering)
  - `apps/web/components/review/SessionSummary.tsx` (Light theme summary modal)
  - `apps/web/lib/types.ts` (TypeScript interfaces)

## Constitution Check

| Principle | Status | Evaluation |
|---|---|---|
| **I. Evidence-Based Learning & Retrieval Practice** | PASS | Mandatory active recall before reveal. Theory concepts tested via mental simulation and self-explanation. |
| **II. Atomic & Diverse Knowledge Representation** | PASS | Replaces monolithic task cards with atomic theory concepts, quizzes, interview scenarios, and targeted practice challenges (refactor, bug hunt, micro-katana). |
| **III. Algorithmic Spaced Repetition** | PASS | 4-tier SM-2 grading with intra-session recycling for failed cards and comprehensive audit logging. |
| **IV. Formative Feedback & Anti-Exploit** | PASS | Clear model answers, deep mechanism explanations, and XP awarded only on valid recall efforts. |
| **V. Test-First Implementation & Data Integrity** | PASS | Non-destructive schema migration, backwards compatibility, automated pytest coverage and Next.js build verification. |

## Implementation Phases

### Phase 1: Curated Multi-Module Theory Generator & Completed-Lessons Guard
- Upgrade `sync_user_cards` in `apps/api/app/services/card_generator.py`:
  - Curate rich theory cards from lesson steps across all modules with clear concept prompts, definitions, and code examples.
  - Guard strictly: only lessons with `UserLessonProgress.is_completed == True` generate and unlock theory cards.
  - Generate engaging practice cards (Refactor, Spot the Bug, Micro-Katana) instead of raw task slugs.

### Phase 2: Cognitive Queue Ordering & Legacy Card Sanitation
- In `apps/api/app/api/routes/review.py`:
  - Order session cards strictly: `theory` (1) -> `quiz` (2) -> `interview` (3) -> `practice`/`micro_task` (4).
  - Automatically sanitize existing cards in SQLite: replace empty prompts and raw `#py-task-calculator` slugs with full problem prompts and solution explanations.

### Phase 3: Light Theme Frontend Redesign
- Redesign `apps/web/app/(platform)/reviews/page.tsx`:
  - Replace all dark containers (`bg-slate-900`, `text-white`) with platform light styling (`bg-stone-50`, `bg-white`, `border-stone-200`, `text-stone-900`).
  - Style stat boxes with soft borders and colored icons.
  - Style filter pills with clean active/inactive states.
- Redesign `apps/web/components/review/ActiveRecallCard.tsx`:
  - Pure white card surface, crisp dark typography, color-coded badges.
  - Clean scratchpad / answer textarea.
  - Interactive quiz option cards in light theme.
  - Specialized view for Practice cards: Spot & Fix the Bug, Refactoring, and Micro-Katana code snippets.
- Redesign `apps/web/components/review/SessionSummary.tsx` to matching light theme.

### Phase 4: Automated Testing & Verification
- Unit and integration tests in `apps/api/tests/test_card_generator.py` and `test_spaced_repetition.py`.
- Next.js build verification (`npm run build`).
