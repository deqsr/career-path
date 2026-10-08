# Feature Specification: Evidence-Based Cognitive Review System & Practice Challenges

**Feature Branch**: `002-evidence-based-review-system`

**Created**: 2026-10-07

**Status**: Ready for Planning

**Input**: User description: "ну это никуда не годится, какого хуя оно темное, и по задачам вообще не понятно что нужно решать, абсолютно. Давай на первую базу теорию (которая тоже почему то не генерируется, хотя она должна быть уже заготовленна по всем модулям и выдаваться на те модули, которые я уже прошел, по научным подходам все организовано, плюс понятно и интересно оформленно, повтор через практику вообще выведи вконец и придумай как это можно обыграть интересно, что бы юзер реально мог решать и развиваться в изучении языка, а не просто очередные таски, которые он делал. Используй Spec Kit"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Harmonious Light Theme UI with Cognitive Hierarchy (Priority: P1)

As a learner studying on the platform,
I want the Spaced Repetition and Memory Cards page (`/reviews`) styled in a clean, high-contrast, premium light theme consistent with the rest of the platform (dashboard, roadmap, lessons, mentor),
So that text and headers are immediately readable, cards have visual depth and clarity, and studying is comfortable without jarring dark blocks or unreadable white-on-white text.

**Why this priority**:
P1 Core Experience. Currently, the review page renders harsh dark containers with white text on a white canvas, creating invisible headers and extreme contrast disparity with the rest of the product. Making the UI light, elegant, and readable is essential for usability.

**Independent Test**:
Can be fully tested by navigating to `/reviews` in the browser, verifying that all page titles, stats, filter tabs, active recall cards, and buttons render in the clean light aesthetic (`bg-stone-50`, `bg-white`, `border-stone-200`, `text-stone-900`) with zero unreadable text or dark mismatched backgrounds.

**Acceptance Scenarios**:
1. **Given** a user navigates to `/reviews`,
   **When** the page renders,
   **Then** the header "Картки пам'яті та розбір матеріалу" and all subheadings are rendered in dark high-contrast typography (`text-stone-900`, `text-stone-600`), and stats cards use clean light containers with soft borders (`bg-white border-stone-200/80`).
2. **Given** an active recall card is displayed,
   **When** the user reads the card,
   **Then** the card surface is clean white (`bg-white`), borders are soft stone (`border-stone-200/90`), tags/badges are color-coded (emerald for theory, amber for quizzes, indigo for interview, violet for practice), and textarea has proper light formatting.
3. **Given** the review session finishes,
   **When** the summary modal/screen appears,
   **Then** the summary card and stats are presented in the same light theme with vibrant celebration badges.

---

### User Story 2 - Pre-Generated Curated Theory Cards for Completed Lessons Only (Priority: P1)

As a learner reviewing curriculum material,
I want theory cards to be comprehensive and pre-generated across all curriculum modules, but issued ONLY for the lessons and modules I have actually completed,
So that I never get tested on concepts I haven't learned yet, and my review starts with rich, foundational theoretical mental models rather than broken empty tasks.

**Why this priority**:
P1 Core Cognitive Science. According to learning science, retrieval practice requires prior encoding. Testing uncompleted lessons causes frustration and failure. Providing high-quality theory cards based strictly on the user's completed modules ensures meaningful spaced repetition.

**Independent Test**:
Can be fully tested by creating a user with progress in Lessons 1-3 of Python Core, verifying that theory cards exist for those lessons with rich prompts and explanations, and confirming that no cards are queued for uncompleted lessons or modules.

**Acceptance Scenarios**:
1. **Given** a user has completed Lesson 1 and Lesson 2 of Python Core,
   **When** review cards are synced,
   **Then** theory cards are created covering the mental models, definitions, and mechanisms of those completed lessons, while lessons 3-19 remain locked.
2. **Given** a user completes a new lesson in any curriculum module,
   **When** they visit the review session,
   **Then** the new lesson's curated theory cards are automatically unlocked and added to their spaced repetition deck.
3. **Given** legacy review cards exist with empty prompts or raw slugs like `#py-task-calculator`,
   **When** the system loads or syncs review cards,
   **Then** all legacy cards are sanitized and enriched with full title, problem prompt, and solution breakdown, completely eliminating empty or broken prompt cards.

---

### User Story 3 - Cognitive Queue Order: Theory First, Quizzes Second, Practice Last (Priority: P1)

As a learner starting a daily review session,
I want the queue to order cards in cognitive sequence: Core Theory & Mental Models first, Quizzes & Diagnostic traps second, Technical Interview scenarios third, and Practical Coding Challenges at the very end,
So that I first reactivate core memory traces and mental models before applying them in hands-on code challenges.

**Why this priority**:
P1 Cognitive Progression. Practicing coding before recalling the underlying concept leads to cognitive overload. Theory-first consolidation primes working memory for practical problem-solving.

**Independent Test**:
Can be fully tested by opening a review session containing theory, quiz, interview, and practice cards, and verifying the queue presents theory items first, followed by quizzes, interview questions, and finally coding challenges.

**Acceptance Scenarios**:
1. **Given** a review session deck containing cards of kinds `theory`, `quiz`, `interview`, and `micro_task`/`practice`,
   **When** the cards are fetched and presented to the user,
   **Then** the cards are prioritized in order: `theory` -> `quiz` -> `interview` -> `practice` / `micro_task`.
2. **Given** a user selects a specific filter tab (e.g. "Теорія" or "Квізи"),
   **When** the filter is clicked,
   **Then** the session focuses exclusively on the selected kind, with active count indicators reflecting due cards.

---

### User Story 4 - Engaging Practice Repetition: Refactor, Bug Hunt & Micro-Katanas (Priority: P2)

As a learner reaching the practice portion of my review,
I want practical repetition to be engaging and skill-building (Code Refactoring, Spot & Fix the Bug, and Micro-Katana syntax idioms with an interactive code runner) instead of re-typing old full tasks into a blank text box,
So that I actively develop real-world engineering intuition, clean code habits, and debugging skills.

**Why this priority**:
P2 High Engagement & Mastery. Repeating old tasks from scratch by typing into a blank note box is tedious and uninspiring. Engaging mini-challenges (refactoring code smells, fixing real bugs, executing idiomatic Python snippets) turn practical review into an enjoyable game.

**Independent Test**:
Can be fully tested by encountering a practice card, viewing the buggy or suboptimal code snippet, using the interactive Python editor, running the code, and comparing with the idiomatic model solution.

**Acceptance Scenarios**:
1. **Given** a practice card of type "Spot & Fix the Bug",
   **When** displayed,
   **Then** the card presents a real code snippet containing a subtle defect (e.g. mutable default argument, off-by-one, shallow copy trap), asks the user to spot or fix it, and provides an interactive runner/tester.
2. **Given** a practice card of type "Refactor Challenge",
   **When** displayed,
   **Then** the card provides working but verbose/un-Pythonic code (e.g. nested loops instead of dict comprehension, manual resource handling instead of context manager) and challenges the user to write the clean idiomatic version.
3. **Given** a practice card of type "Micro-Katana Idiom",
   **When** displayed,
   **Then** the card specifies a 2-4 line Pythonic challenge with inputs and expected outputs, allowing instant code execution and solution reveal.

---

## Edge Cases

- **User has completed zero lessons**: Review page displays a welcoming empty state encouraging them to complete their first lesson in the roadmap to unlock memory cards.
- **User has completed all lessons in multiple modules**: Review session limits daily queue to manageable chunks (e.g. max 20-30 due cards) with priority on lapsed and overdue cards, preventing fatigue.
- **Legacy cards with empty prompts**: Backend automatically migrates existing cards without prompts to proper titles and descriptions, ensuring no card ever shows a raw `#id` with empty content.
- **Offline / Code Runner failure**: If the backend execution runner is unreachable, the practice card falls back gracefully to manual self-check comparison without blocking review progression.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST render the entire `/reviews` page and review card components in a light, high-contrast theme consistent with the platform palette (`bg-stone-50`, `bg-white`, `border-stone-200`, `text-stone-900`).
- **FR-002**: System MUST generate and seed curated, high-quality theory cards across all curriculum modules (`python-core`, `web-api`, `postgresql`, `async-architecture`, `ai-backend`, etc.).
- **FR-003**: System MUST unlock/issue review cards ONLY for lessons and modules that the user has already completed (`is_completed == True`).
- **FR-004**: System MUST sequence due review cards in cognitive order: `theory` first, `quiz` second, `interview` third, `practice` / `micro_task` last.
- **FR-005**: Practice cards MUST provide structured, developmental challenge formats: Refactor Challenge, Spot & Fix the Bug, and Micro-Katana Idiom.
- **FR-006**: Practice cards MUST provide clear problem statements, code starter snippets, and an interactive code editor with run/test capability where applicable.
- **FR-007**: System MUST sanitize all legacy review cards, replacing empty prompts with clear lesson/task titles, problem statements, and solutions.
- **FR-008**: System MUST support 4-tier grading (`Again`, `Hard`, `Good`, `Easy`) with immediate in-session recycling for `Again` ratings.
- **FR-009**: System MUST support filtering by card kind (`all`, `theory`, `quiz`, `interview`, `practice`).
- **FR-010**: System MUST award XP and log review history for each evaluated card.

### Key Entities

- **ReviewCard**: Extended with `challenge_type` (`concept`, `bug_hunt`, `refactor`, `micro_katana`, `diagnostic_quiz`, `interview_deep_dive`), `code_starter`, `test_cases`, and rich explanatory markdown.
- **UserLessonProgress**: Source of truth for completed lessons determining unlocked theory cards.
- **ReviewLog**: Audit record storing card ID, rating, elapsed time, and timestamp.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of text and UI elements on `/reviews` pass WCAG AA contrast standards in light mode with zero unreadable text or dark mismatched backgrounds.
- **SC-002**: 0% of active review cards display raw ID slugs (e.g. `#py-task-calculator`) or empty prompts.
- **SC-003**: 100% of unlocked theory cards belong exclusively to lessons the user has completed.
- **SC-004**: Review sessions order cards strictly by cognitive hierarchy: Theory -> Quiz -> Interview -> Practice.
- **SC-005**: 100% of practice challenges provide a concrete code snippet, clear objective, and model solution.

## Assumptions

- Users navigate through curriculum lessons and mark them completed as they study.
- Existing SQLite database schema can be upgraded non-destructively to enrich card records.
- Standard web browsers support keyboard shortcuts (Space to reveal, 1-4 to grade) during review.
