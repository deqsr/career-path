# Research & Architectural Decisions: Evidence-Based Review System

**Feature**: `002-evidence-based-review-system`
**Date**: 2026-10-07

## 1. Visual Theme: Unified Light Platform Palette

### Decision
Fully refactor `/reviews/page.tsx`, `ActiveRecallCard.tsx`, and `SessionSummary.tsx` to the platform's primary light theme:
- Canvas background: `bg-stone-50` / `bg-[#faf9f6]`
- Card surfaces: `bg-white` with `border-stone-200/80` and subtle shadows (`shadow-xs` / `shadow-sm`)
- Typography: Primary titles in `text-stone-900`, body in `text-stone-700`, secondary in `text-stone-500`
- High-contrast badges:
  - Theory: Emerald (`bg-emerald-50 text-emerald-700 border-emerald-200`)
  - Quiz: Amber (`bg-amber-50 text-amber-700 border-amber-200`)
  - Interview: Indigo (`bg-indigo-50 text-indigo-700 border-indigo-200`)
  - Practice / Bug Hunt / Refactor: Violet / Cyan (`bg-violet-50 text-violet-700 border-violet-200`)
- Input areas: Clean stone textarea with `bg-stone-50/70`, `border-stone-200`, dark readable text `text-stone-900`
- Grade buttons:
  - 1 Again: Rose (`bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100`)
  - 2 Hard: Amber (`bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100`)
  - 3 Good: Sky (`bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100`)
  - 4 Easy: Emerald (`bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100`)

### Rationale
Eliminates the jarring black-box collision with the white page and fixes unreadable white-on-white text, providing a calm, legible, premium learning experience.

---

## 2. Theory-First Cognitive Sequencing

### Decision
Enforce strict cognitive hierarchy when ordering session decks:
1. `theory` (Mental models, foundational concepts, definitions)
2. `quiz` (Diagnostic discrimination, misconceptions)
3. `interview` (Synthesis, production trade-offs, architecture)
4. `micro_task` / `practice` / `task` (Practical code application at the end)

### Rationale
According to cognitive load theory (Sweller, 1988) and retrieval practice principles (Roediger & Karpicke, 2006), conceptual schemas must be activated before problem-solving. Reviewing high-level rules first primes working memory for coding challenges.

---

## 3. Curated Theory Cards & Completed-Lessons Guard

### Decision
- Pre-generate/curate rich theory cards for all 9 curriculum modules (`python-core`, `web-api`, `postgresql`, `async-architecture`, `problem-solving`, `ai-backend`, `delivery-security`, `engineering-habits`, `portfolio-job`).
- Each lesson step yields an atomic theory card with:
  - Clear mental model question / prompt
  - Core mechanism explanation
  - Canonical code example
  - Key points / takeaways
- **Gate**: During sync, cards are generated and unlocked **only** for lessons where `UserLessonProgress.is_completed == True` (or completed modules). Uncompleted lessons generate zero cards.

### Rationale
Testing uncompleted material causes learner frustration, anxiety, and invalidates SRS intervals. Prior encoding is a mandatory prerequisite for spaced retrieval practice.

---

## 4. Engaging & Developmental Practice Challenges

### Decision
Transform boring "retype the task" cards into 3 engaging mini-challenge formats:
1. **Refactor Challenge (`refactor`)**:
   - Suboptimal code (nested loops, mutable default arguments, manual open/close, missing comprehensions).
   - Challenge: "Refactor to idiomatic, clean Python".
2. **Spot & Fix the Bug (`bug_hunt`)**:
   - Code snippet with a subtle real-world bug (scoping, shallow copy, exception handling, asyncio un-awaited coroutine).
   - Challenge: "Spot the bug and fix it".
3. **Micro-Katana Idiom (`micro_katana`)**:
   - 2-4 lines of idiomatic Python syntax applying the lesson pattern.
   - Interactive runner with instant test feedback.

### Rationale
Real engineering skill comes from code reading, refactoring, and debugging, not copy-pasting old homework. This gamifies practice repetition and provides continuous dopamine and learning growth.

---

## 5. Legacy Card Migration & Sanitization

### Decision
Write an idempotent migration / sync cleaner:
- Scan `review_cards` for empty prompts or cards with `prompt like 'Повторення матеріалу: #%'`.
- If associated with a learning task or lesson, enrich with the actual task title, problem prompt, and solution explanation.
- Delete or replace orphaned dummy cards with 0 content.

### Rationale
Completely eradicates broken cards like `#py-task-calculator` from user databases forever.
