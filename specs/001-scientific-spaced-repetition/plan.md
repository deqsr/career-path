# Implementation Plan: Scientific Spaced Repetition & Multi-Modal Memory Cards

**Branch**: `001-scientific-spaced-repetition` | **Date**: 2026-10-07 | **Spec**: [spec.md](file:///c:/Users/daniil/Desktop/123/career-path/specs/001-scientific-spaced-repetition/spec.md)

**Input**: Feature specification from `specs/001-scientific-spaced-repetition/spec.md`

## Summary

Completely redesign the spaced repetition and memory cards system to implement an evidence-based cognitive science architecture:
1. **Multi-Source Card Pool**: Generate atomic cards from completed lessons (theory concepts & micro-tasks), quizzes (including missed questions for error recovery), and interview questions.
2. **Active Retrieval Flow**: Enforce recall before reveal (user inputs scratch answer or selects quiz option before reference answer and rubric are shown).
3. **Modern 4-Grade Scheduler**: Replace ambiguous 0-5 scale with standard 4-tier ratings (`Again=1`, `Hard=2`, `Good=3`, `Easy=4`) and in-session relearning for lapsed cards.
4. **Audit Logging & Analytics**: Track all reviews in `ReviewLog` with retention analytics.

## Technical Context

**Language/Version**: Python 3.12 (Backend), TypeScript / Node.js 20+ (Frontend)  
**Primary Dependencies**: FastAPI, SQLAlchemy (asyncio), Pydantic v2, Next.js 16 (App Router), Tailwind CSS, Lucide React  
**Storage**: SQLite (`apps/api/career.db`)  
**Testing**: `pytest`, `pytest-asyncio`, Next.js component testing  
**Target Platform**: Web application (Windows / macOS local development & Docker)  
**Project Type**: Full-stack web application (FastAPI backend + Next.js frontend)  
**Performance Goals**: <50ms review card load, instant client-side card flipping and keyboard response  
**Constraints**: Zero data loss for existing users; seamless SQLite schema evolution via `ensure_schema.py`

## Constitution Check

- **I. Evidence-Based Learning & Retrieval Practice**: PASS — Retrieval required before reveal; passive flipping eliminated.
- **II. Atomic & Diverse Knowledge Representation**: PASS — Sourcing across theory, quizzes, micro-tasks, and interview concepts.
- **III. Algorithmic Spaced Repetition & Review Logs**: PASS — 4-tier scheduling engine with `ReviewLog` persistence and in-session relearning.
- **IV. Formative Strategy Feedback**: PASS — Explanations and self-assessment rubrics provided upon reveal.
- **V. Test-First Implementation**: PASS — Comprehensive pytest suites for scheduler, card generator, and review routes.

## Project Structure

### Documentation (this feature)

```text
specs/001-scientific-spaced-repetition/
├── plan.md              # Implementation Plan
├── research.md          # Phase 0 Research & Algorithm Decisions
├── data-model.md        # Phase 1 Data Model & Migrations
├── contracts/
│   └── reviews.yaml     # OpenAPI Endpoints Contract
├── quickstart.md        # Manual & Automated Verification Guide
├── checklists/
│   └── requirements.md  # Spec Quality Checklist
└── spec.md              # Feature Specification
```

### Source Code Planned Modifications

```text
apps/api/
├── app/
│   ├── api/
│   │   ├── routes/
│   │   │   ├── review.py           # Updated session, sync, submit, stats endpoints
│   │   │   ├── lessons.py          # Trigger card sync on lesson completion
│   │   │   └── assessment.py       # Trigger card sync on quiz completion
│   │   └── schemas/
│   │       └── learning.py         # Updated Pydantic review schemas
│   ├── db/
│   │   ├── models.py               # ReviewCard updates & ReviewLog model
│   │   └── ensure_schema.py        # Idempotent SQLite migrations
│   └── services/
│       ├── spaced_repetition.py    # 4-tier cognitive scheduler service
│       └── card_generator.py       # Multi-source card synthesis service
└── tests/
    └── test_spaced_repetition.py   # Unit & integration tests

apps/web/
├── app/(platform)/reviews/
│   └── page.tsx                    # Redesigned 2-stage active recall UI
├── components/review/
│   ├── ActiveRecallCard.tsx        # Card interface (scratchpad, options, rubric)
│   ├── SessionCompleteSummary.tsx  # Completion stats & accuracy report
│   └── ReviewStatsBar.tsx          # Deck metrics & progress indicator
└── lib/
    ├── api.ts                      # Updated API client methods
    └── types.ts                    # Updated ReviewCard, ReviewLog, Stats types
```

## Phase Strategy & Milestones

1. **Phase 1: Backend Foundation (TDD)**
   - Update `models.py` and `ensure_schema.py` for `ReviewCard` and `ReviewLog`.
   - Implement `services/spaced_repetition.py` (4-grade scheduling with in-session relearning).
   - Implement `services/card_generator.py` (extract theory, quiz, micro-task, and interview cards).
   - Write pytest test suite `tests/test_spaced_repetition.py` to verify scheduling & generation.
2. **Phase 2: Backend API Endpoints**
   - Update `routes/review.py` (`/session`, `/submit`, `/sync`, `/stats`).
   - Connect lesson/quiz completion hooks to card generator.
3. **Phase 3: Frontend Redesign**
   - Update `lib/types.ts` and `lib/api.ts`.
   - Rebuild `app/(platform)/reviews/page.tsx` with 2-stage active retrieval, scratchpad, quiz options, rubric breakdown, 4-button grading, and keyboard shortcuts (`1-4`, `Space`).
4. **Phase 4: Verification & Convergence**
   - Run full test suite, verify database evolution on `career.db`, perform end-to-end verification.
