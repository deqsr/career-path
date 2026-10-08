# Feature Specification: Scientific Spaced Repetition & Multi-Modal Memory Cards

**Feature Branch**: `001-scientific-spaced-repetition`

**Created**: 2026-10-07

**Status**: Draft

**Input**: User description: "мне не нравится то как у нас реализованы повторения. Мы же собирались применять научный подход, который забустит обучение кратно. Картки памяти надо полностью переработать, с упором на разбор пройденной теории, квизов и тд. Делай через spec-kit"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Multi-Source Active Recall Cards (Priority: P1)

As a learner returning to review past topics,
I want memory cards generated from multiple curriculum sources (lesson theory concepts, quiz questions, and interview key points) with active retrieval required before reveal,
So that my memory retention is reinforced through genuine cognitive effort rather than passive reading.

**Why this priority**:
P1 MVP core. Current cards only mirror completed task titles with no actual retrieval. Generating atomic cards across theory, quizzes, and interview concepts with mandatory recall attempts directly solves the primary user pain point.

**Independent Test**:
Can be fully tested by completing Lesson 1 and Quiz 1, navigating to `/reviews`, observing atomic cards for theory concepts and quiz items, and being unable to see the answer until submitting an active recall attempt (text response or option selection).

**Acceptance Scenarios**:

1. **Given** a learner has completed a lesson with theoretical concepts,
   **When** they open the review queue,
   **Then** they receive atomic cards prompting them to define or explain the core concept, with the answer hidden until they submit their recall attempt.
2. **Given** a learner made an error on a module quiz,
   **When** review cards are generated,
   **Then** the missed quiz question is converted into an active recall card with complete explanatory feedback explaining why alternative choices are incorrect.
3. **Given** an active card is displayed on the screen,
   **When** the user attempts recall,
   **Then** the system provides a scratch/answer input area and only reveals the reference answer, breakdown, and self-scoring options after submission.

---

### User Story 2 - Evidence-Based 4-Grade Spaced Repetition & Session Queue (Priority: P1)

As a learner completing a daily review session,
I want my recall graded on an intuitive 4-tier scale (Again, Hard, Good, Easy) with failed items immediately recycled into the current session,
So that I don't leave a session with unlearned lapses and my review intervals adapt accurately to my memory stability.

**Why this priority**:
P1 MVP core. The current 0-5 scale has misleading UX ("2 - Згадав" resets interval as failure) and never recycles failed cards within the same session. A 4-grade scale with intra-session relearning is the proven cognitive science standard.

**Independent Test**:
Can be fully tested by failing a card (selecting "Again / Не згадав"), verifying it is appended to the back of the active session deck, and confirming that succeeding on it advances its due date according to spaced repetition rules while recording an entry in the review log.

**Acceptance Scenarios**:

1. **Given** a learner evaluates their answer as "Again" (failure),
   **When** they click "Again",
   **Then** the card is placed at the end of the current session queue to be re-tested before the session concludes, and its interval is reset to day 1.
2. **Given** a learner evaluates their answer as "Good" or "Easy",
   **When** they submit the rating,
   **Then** the card interval increases according to the spaced repetition algorithm, the card exits the current session, and an audit review log record is created.
3. **Given** all cards in the session are successfully reviewed,
   **When** the queue reaches zero,
   **Then** the user sees a completion summary showing total reviewed cards, accuracy breakdown, and XP earned for the session.

---

### User Story 3 - Smart Error Recovery Deck & Topic Filtering (Priority: P2)

As a learner preparing for an assessment or interview,
I want to filter my review sessions by topic/module or focus specifically on a "Misconceptions & Missed Quizzes" deck,
So that I can diagnose and repair specific theoretical weaknesses without waiting for scheduled intervals.

**Why this priority**:
P2 high value. Allows targeted remediation of weak spots (e.g. tricky Python scoping, mutability pitfalls) on demand.

**Independent Test**:
Can be tested by selecting the "Quiz Mistakes & Traps" filter on the reviews page and verifying that only cards derived from incorrect diagnostic/quiz attempts are presented for cramming/review.

**Acceptance Scenarios**:

1. **Given** a user with accumulated reviews across several modules,
   **When** they select a specific module filter (e.g. "Python Core"),
   **Then** only due cards belonging to that module's nodes are loaded into the queue.
2. **Given** a user has answered quiz questions incorrectly,
   **When** they click "Practice Mistakes / Робота над помилками",
   **Then** the session presents those misconception cards in an interleaved order with explanatory deep dives.

---

### User Story 4 - Code Micro-Recall & Syntax Reproduction (Priority: P3)

As a learner practicing programming syntax,
I want micro-task cards that ask me to type short 1-3 line code idioms from memory (e.g., dict comprehension, slicing, exception handling),
So that I develop muscle memory and fluent syntax recall.

**Why this priority**:
P3 refinement. Bridges theoretical knowledge and practical typing fluidity.

**Independent Test**:
Can be tested by opening a code micro-card, typing the required Python snippet, and viewing a side-by-side diff against the canonical idiom.

**Acceptance Scenarios**:

1. **Given** a micro-task card asking for a specific Python expression or construct,
   **When** the user types their code and clicks check,
   **Then** they see their code alongside the reference solution and explanation, followed by self-rating options.

---

## Edge Cases

- **Zero Cards Due**: When no reviews are due, the UI displays an encouraging state with stats (cards mastered, retention rate, next review time) and provides an option for optional "Free Practice / Extra Review".
- **Brand New Learner**: When a user has completed 0 lessons and 0 quizzes, the review page displays an informative onboarding guide explaining how active recall cards are unlocked as they complete lessons and quizzes.
- **Repeated Lapses (Session Loop Limit)**: If a user fails the same card 3 times in a single session, the system provides a "Hint & Breakdown" step rather than looping indefinitely, and schedules the card for next-day review.
- **Offline / Network Interruption during Review**: Review submissions cache locally or gracefully retry so that progress isn't lost if connection drops mid-session.
- **Existing Database Compatibility**: Existing `ReviewCard` records in SQLite databases must be seamlessly migrated with default card types without crashing the application or losing historic interval data.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support multiple card kinds: `theory` (conceptual definitions), `quiz` (multiple-choice & misconception retrieval), `micro_task` (syntax/code recall), and `interview` (technical interview key points).
- **FR-002**: System MUST automatically generate and activate review cards upon user lesson completion and quiz attempt submission based on curriculum content.
- **FR-003**: System MUST require an active retrieval attempt (text typing, code entry, or option selection) before showing the canonical answer, rationale, and grading buttons.
- **FR-004**: System MUST implement a standardized 4-button cognitive grading scale: `Again` (quality 1), `Hard` (quality 2), `Good` (quality 3), `Easy` (quality 4).
- **FR-005**: System MUST maintain an in-session relearning queue where any card marked `Again` is re-presented at the end of the active session until recalled or reaching the safety loop limit (3 attempts).
- **FR-006**: System MUST persist every review event in a dedicated `ReviewLog` entity, recording user ID, card ID, rating, elapsed days, interval, and review timestamp.
- **FR-007**: System MUST calculate review intervals using an evidence-based scheduling model that adjusts intervals and ease factors monotonically based on the 4-tier rating.
- **FR-008**: System MUST reward XP only upon completing valid review attempts (+10 XP per session item, with streak bonus), preventing duplicate XP farming on immediate repeat failures.
- **FR-009**: System MUST allow users to view their review statistics, including cards due today, total cards in deck, retention rate (accuracy %), and mastery count.
- **FR-010**: System MUST provide keyboard shortcuts on desktop (e.g. Space to reveal, 1-4 for ratings) to support fluent, rapid review sessions.
- **FR-011**: System MUST provide topic-based filtering allowing learners to review all modules or isolate a specific module/topic.
- **FR-012**: System MUST display rich formatted explanations with syntax-highlighted code blocks for technical answers.
- **FR-013**: System MUST handle existing legacy `ReviewCard` rows by providing automatic default mappings (`source_type='task'`) during migration.

### Key Entities

- **ReviewCard**:
  - `id`: Unique identifier (UUID string).
  - `user_id`: Reference to the learner.
  - `card_kind`: Enum/String (`theory`, `quiz`, `micro_task`, `interview`, `task`).
  - `source_id`: Reference to lesson step, quiz question, interview question, or task.
  - `node_id`: Reference to the roadmap module for topic filtering.
  - `prompt`: Question or recall prompt presented to the user.
  - `model_answer`: Canonical answer revealed after retrieval.
  - `explanation`: Detailed explanation of the underlying theory or rationale.
  - `options`: Optional list of choices (for quiz-based cards).
  - `key_points`: Optional list of rubric items (for theory and interview cards).
  - `ease_factor`: Float representing card difficulty / multiplier.
  - `interval_days`: Current interval in days.
  - `repetitions`: Number of successful consecutive reviews.
  - `lapses`: Total number of times recall failed.
  - `due_at`: Datetime when card is next due.
  - `last_reviewed_at`: Datetime of the most recent review.

- **ReviewLog**:
  - `id`: Unique identifier (UUID string).
  - `user_id`: Reference to learner.
  - `card_id`: Reference to the reviewed card.
  - `rating`: Integer grade (1=Again, 2=Hard, 3=Good, 4=Easy).
  - `old_interval_days`: Interval prior to review.
  - `new_interval_days`: Updated interval after review.
  - `review_duration_seconds`: Approximate time spent on recall.
  - `created_at`: Datetime of the review event.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of review cards enforce active recall before showing the reference answer and explanation.
- **SC-002**: The review deck sources items from at least 4 distinct content types (theory steps, quizzes, interview questions, and tasks).
- **SC-003**: 100% of failed review items ("Again") are recycled within the same session until resolved or capped.
- **SC-004**: Full auditability: 100% of completed reviews generate an immutable record in `ReviewLog`.
- **SC-005**: Smooth migration: 0 database errors or data loss for existing users and existing `career.db` state.
- **SC-006**: Session completion speed: Average review interaction per card takes under 30 seconds with responsive keyboard controls.

---

## Assumptions

- **Target Audience**: Self-directed junior and intermediate Python developers preparing for technical interviews and production work.
- **Curriculum Source**: Curriculum content is loaded from YAML module files (`apps/api/app/content/modules/*.yaml`) and existing lesson/quiz database tables.
- **Environment**: Backend runs FastAPI with SQLite in local development and test environments; frontend runs Next.js 16.
- **Device Support**: Optimized for desktop with keyboard controls, fully responsive for tablet and mobile screens.
- **Offline / Single Device Usage**: Database is stored locally in `career.db` and synchronized via Git as defined in the project architecture.
