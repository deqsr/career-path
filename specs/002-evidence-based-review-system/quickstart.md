# Quickstart Validation: Evidence-Based Review System

**Feature**: `002-evidence-based-review-system`
**Date**: 2026-10-07

## Prerequisites

- Backend virtualenv: `apps/api/.venv`
- Frontend dependencies: `apps/web/node_modules`
- SQLite database: `apps/api/career.db`

## Verification Scenarios

### Scenario 1: Verify Light Theme & Accessibility
1. Start frontend: `npm run dev` in `apps/web`.
2. Open `http://localhost:3000/reviews`.
3. Verify:
   - Header text is clearly visible in dark bold font (`text-stone-900`) on light background (`bg-stone-50` / `bg-white`).
   - Stat cards are light cards with soft borders and colored icons.
   - Active recall card is white with crisp text and high-contrast badges.
   - Zero dark-mode clash or unreadable white-on-white text.

### Scenario 2: Verify Completed Lessons Gate
1. Check that a user with completed lessons in `python-core` receives theory cards ONLY for those completed lessons.
2. Verify that uncompleted lessons do not generate cards.
3. Mark a new lesson completed and run sync: confirm new theory cards appear.

### Scenario 3: Verify Cognitive Sequencing (Theory First, Practice Last)
1. Fetch review session: `GET /api/review/session`.
2. Verify that cards in the list follow the order:
   - `card_kind == 'theory'` comes first.
   - `card_kind == 'quiz'` comes second.
   - `card_kind == 'interview'` comes third.
   - `card_kind in ('practice', 'micro_task')` comes last.

### Scenario 4: Verify Engaging Practice Challenge Formats
1. Inspect practice cards: confirm none of them are raw `#py-task-calculator` slugs.
2. Confirm challenges provide either:
   - "Spot & Fix the Bug" with defective snippet and explanation.
   - "Refactor Challenge" with suboptimal code and clean target.
   - "Micro-Katana" with interactive Python execution.

### Scenario 5: Automated Test Suite
Run backend tests:
```powershell
cd apps/api
.venv\Scripts\pytest -v tests/test_spaced_repetition.py tests/test_card_generator.py
```
Run frontend build:
```powershell
cd apps/web
npm run build
```
