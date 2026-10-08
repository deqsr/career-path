# Career Path Constitution

## Core Principles

### I. Evidence-Based Learning & Retrieval Practice (NON-NEGOTIABLE)
The learning system MUST be grounded in cognitive science: active retrieval practice, spaced repetition, desirable difficulties, and elaboration. Passive reading or flipping cards without an active recall attempt does not count toward mastery. The system must require active recall (free text, code reproduction, or targeted quiz choices) before revealing the correct explanation.

### II. Atomic & Diverse Knowledge Representation
Review material must not be limited to coarse task titles. The system MUST generate atomic, actionable recall items from multiple curriculum sources:
- **Theory & Concepts**: Key takeaways, definitions, and mental models from lesson content and steps.
- **Quiz Questions & Error Traps**: Conceptual diagnostic questions and mistakes made during lesson progression.
- **Micro-tasks & Code Snippets**: Short syntax and idiom reproduction challenges.
- **Interview Core Questions**: Key points and red flags for technical interview readiness.
Monolithic cards that simply repeat long task briefs are strictly prohibited.

### III. Algorithmic Spaced Repetition with Rich Review Logs
Spaced repetition must be governed by an evidence-based scheduling model (e.g. FSRS or modern 4-tier SM-2 with clear Again / Hard / Good / Easy semantics).
- Every review event MUST be logged with card ID, rating, elapsed time, and timestamp.
- Lapsed items (failed recall) MUST be rescheduled within the session or next day rather than permanently advancing intervals.
- The schedule must support load balancing and avoid artificial card starvation or infinite debt.

### IV. Formative Strategy Feedback & Anti-Exploit Gamification
The system must provide immediate, constructive feedback that explains the underlying mechanism when a user errs, prompting self-explanation and elaboration.
- Gamification (XP, streaks, levels) MUST reward retention, recall accuracy, and genuine challenge completion, not spamming retries or empty submissions.
- Empty or boilerplate answers must never award completion XP or reset SRS cooldowns.

### V. Test-First Implementation & Data Integrity (NON-NEGOTIABLE)
All algorithmic scheduling logic, card generators, scoring rules, and database schema updates must follow Test-Driven Development (TDD):
- Scheduling algorithms and API endpoints MUST have automated test coverage before being marked complete.
- SQLite database mutations must maintain backwards compatibility, preserve user progression history, and handle schema updates idempotently.
- Frontend and backend contracts must be strictly validated with matching Pydantic schemas and TypeScript interfaces.

## Learning Architecture & Standards

- **Backend**: FastAPI with async SQLAlchemy, Pydantic v2 schemas, and explicit endpoint contracts.
- **Frontend**: Next.js 16 (App Router), Tailwind CSS, Lucide icons, responsive and accessible UI components with full keyboard navigation for reviews.
- **AI & Evaluation**: AI Mentor integration via OpenAI-compatible gateway (OmniRoute), strictly using clear grading rubrics and deterministic fallbacks that never silently mask evaluation failures.

## Governance

- This Constitution defines the non-negotiable principles governing all feature specifications, plans, and implementations within the Career Path ecosystem.
- Any amendment requires updating this document, justifying architectural rationale, and verifying that learning outcomes remain measurable and evidence-backed.
- All subsequent specs (`specs/*`), plans, and tasks must explicitly trace their functional requirements and acceptance criteria back to these core principles.

**Version**: 1.0.0 | **Ratified**: 2026-10-07 | **Last Amended**: 2026-10-07
