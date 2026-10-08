# Phase 0 Research: Scientific Spaced Repetition & Multi-Modal Cards

## 1. Algorithmic Scheduling Model

### Context & Need
The current scheduler (`services/sm2.py`) uses raw 1987 SM-2 with a 0-5 rating scale. In the UI, the buttons ("0 — Повний нуль" to "5 — Ідеально") confuse users; button "2 — Згадав" ("Remembered") is treated by SM-2 as a failure (`q < 3`), resetting the interval to 1 day. Furthermore, failed cards are dropped until tomorrow, meaning learners leave a session without reinforcing lapses.

### Decision
Adopt a modern 4-tier cognitive schedule (Anki / FSRS-aligned) with in-session relearning:
- **Grades**:
  - `1: Again (Не згадав)`: Total recall failure. Interval reset to 1 day, ease factor penalized by 0.20, lapse counter incremented, card appended to active session queue.
  - `2: Hard (Важко згадав)`: Recalled with substantial struggle or hesitation. Interval scaled conservatively (`interval * 1.2`), ease factor reduced by 0.15.
  - `3: Good (Добре)`: Standard accurate recall. Interval scaled by current ease factor (`interval * ease`), repetitions incremented.
  - `4: Easy (Легко)`: Effortless, immediate recall. Interval scaled aggressively (`interval * ease * 1.3`), ease factor boosted by +0.15.
- **In-Session Relearning**: Lapsed cards re-appear at the end of the current session up to a maximum safety limit of 3 tries.
- **Audit Logging**: Every rating is stored immutably in `ReviewLog` with latency and interval transitions.

---

## 2. Multi-Source Card Generation

### Context & Need
Currently, the ONLY card creator is practical task completion (`routes/tasks.py` L182-197), creating cards with `prompt="Повторіть практичне завдання: {title}"` and `summary=task.brief`. Quizzes, lesson theory, micro-tasks, and interview questions never produce review items.

### Decision
Implement a centralized card synchronization service (`services/card_generator.py`) called when:
1. A lesson is completed (`routes/lessons.py`).
2. A quiz is submitted (`routes/assessment.py`).
3. A task is completed (`routes/tasks.py`).
4. A user requests review sync / opens `/reviews`.

### Card Typologies:
| Card Kind | Source | Prompt Pattern | Hidden Model Answer / Criteria |
|---|---|---|---|
| `theory` | `LessonStep` & `Lesson` | Core question or concept definition from step title/outcome | Explanatory synthesis + key takeaways |
| `quiz` | `QuizQuestion` | Multiple-choice prompt with scrambled options | Correct option + detailed explanation |
| `micro_task` | `LessonStep.micro_task` | Code reproduction challenge prompt | Canonical Python snippet + explanation |
| `interview` | `InterviewQuestion` | Technical interview question | `key_points`, `red_flags`, `model_answer` |
| `task` | `LearningTask` | Problem statement synthesis | Solution architecture + key criteria |

---

## 3. Active Retrieval UI / UX Interaction

### Context & Need
Currently, the UI shows the prompt and immediately provides "Показати відповідь / опис", encouraging passive reading and illusion of competence (Wisniewski et al., 2020).

### Decision
The frontend review screen enforces a 2-stage interaction:
1. **Stage 1 (Retrieval Effort)**:
   - User is presented with the prompt.
   - For `quiz` cards: User selects their answer option.
   - For `theory`, `interview`, and `micro_task` cards: A scratchpad / answer input is provided where the user types their thoughts or code before proceeding (or clicks "I'm ready to check").
2. **Stage 2 (Formative Feedback & Self-Assessment)**:
   - Reference answer and rationale are revealed.
   - For quiz cards: Instant correct/incorrect highlighting + full explanation.
   - For theory/interview cards: Rubric bullet points ("Did you mention X? Did you avoid Y?").
   - 4 clear rating buttons (`Again`, `Hard`, `Good`, `Easy`) with keyboard triggers `1`, `2`, `3`, `4`.

---

## 4. Database & Migration Strategy

### Decision
- Keep SQLite compatibility without requiring manual database resets or wiping user progress.
- In `app/db/ensure_schema.py`:
  - Enhance table `review_cards` by adding nullable/defaulted columns: `card_kind`, `node_id`, `prompt`, `model_answer`, `explanation`, `options_json`, `key_points_json`, `lapses`, `last_reviewed_at`.
  - Create table `review_logs`: `(id, user_id, card_id, rating, old_interval, new_interval, duration_seconds, created_at)`.
  - Backfill existing legacy cards with `card_kind='task'`.
