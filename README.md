<div align="center">

# Career Path

### An open-source, AI-assisted learning platform that tests what you *can do*, not what you clicked through.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Status: alpha](https://img.shields.io/badge/status-alpha-orange.svg)](#project-status)
![Python 3.12](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

🇺🇦 [Українська версія](README.uk.md) · 🗺 [Roadmap](ROADMAP.md) · 📐 [Architecture](docs/ARCHITECTURE.md) · 🧠 [Learning model](docs/LEARNING_MODEL.md)

</div>

---

> [!WARNING]
> **This is an early alpha, not a release.** The core learning loop works end to end
> and is used daily by its author, but content review, onboarding and deployment are
> still in progress. Expect breaking changes. See [Project status](#project-status).

## Highlights

- **AI grades that quote their evidence.** No quote from the learner's answer, no credit.
- **Mastery you cannot click through.** Hints and self-ratings never count as success.
- **Runs on your own model**, hosted or local; your key is never stored on the server.
- **Untrusted code is isolated** in a separate sandbox with no network and no secrets.
- **Content as code:** 91 lessons in reviewable YAML, changed through pull requests.

📖 [Self-hosting](docs/SELF_HOSTING.md) · [Learning with Codex & ChatGPT](docs/guides/ai-coding-assistants.md) (Ukrainian) · [From an AI-assisted bug fix to a portfolio and interview](docs/guides/ai-assisted-job-ready-workflow.md) (Ukrainian)

## Try a review before signing up

The public landing page includes a short, synthetic code-review scenario. The
screenshot shows a repeated request producing two reservations instead of one,
and the feedback after choosing to request a correction. This is an authored
browser-only demo, not a live AI verdict, learner code execution or mastery score.

![Career Path public review demo: expected one reservation, actual two, correction requested](docs/screenshots/public-review-demo-en.webp)

## Why

Most online courses measure progress by lessons opened and videos watched. That
number says very little about whether a learner can recall an idea a week later or
apply it to a problem they have never seen.

Career Path is built around the opposite principle: **only verified evidence counts.**
A completed lesson unlocks practice; it does not count as knowledge. An answer
given after a hint is recorded as *assisted*, not as success. A learner's
dashboard separates independent answers, assisted answers, self-checks, transfer to a
new example and delayed recall, so both the learner and the system know what has
actually stuck.

The first track is **Python Backend (Junior → first job)**, written in Ukrainian for
learners entering the Ukrainian and European job market. The engine itself is
language- and subject-agnostic, and opening it to every language is the next major
milestone.

## What already works

### 🧭 Structured, prerequisite-aware curriculum

| | |
|---|---|
| **9 modules** | Python Core → Engineering habits → Problem solving → Web & FastAPI → PostgreSQL → Async architecture → Delivery & security → AI in the backend → Portfolio & job search |
| **91 lessons, 321 steps** | Theory broken into small steps, each with a micro-exercise |
| **189 practice tasks** | Business-framed tasks with acceptance criteria and starter code |
| **330 progressive hints** | Hint 1 → 2 → 3, so help is given without spoiling the solution |
| **139 quiz questions, 58 interview questions** | Module quizzes, a diagnostic quiz and an interview-prep bank with hidden model answers |

Content lives in versioned YAML (`apps/api/app/content/`), is validated by scripts,
and is synced into the database on start, so lessons can be reviewed and changed
through pull requests like code.

### 🤖 AI that is useful *and* accountable

- **Context-aware AI mentor.** The mentor sees what the learner is looking at: the
  current lesson step, the task statement, their code and its output. Answers are
  grounded in the course itself through **retrieval-augmented generation** over the
  knowledge base, using multilingual `e5-small` embeddings and `pgvector` cosine
  search, with a transparent lexical fallback when embeddings are unavailable.
- **Bring your own model.** Works with any OpenAI-compatible endpoint (hosted or
  local) with an ordered model fallback chain. The key stays in the browser and in
  request headers only; it is never stored in the database or logs. Private network
  endpoints are blocked in production to prevent SSRF.
- **Rubric-bound AI grading of open answers.** Short answers are graded against the
  author's rubric criterion by criterion (`met / partial / missed`). For every
  criterion marked as met, the model has to **quote the exact part of the learner's
  answer** that proves it, so grades cannot be hallucinated. The answer is treated as
  untrusted data to resist prompt injection, and a calibration harness checks the
  grader against labelled examples.
- **Questions from your own notes.** Learners keep private Markdown notes. On
  request, the AI drafts recall questions and topic quizzes from them; the learner
  reviews and approves every draft before it goes into their rotation. Editing or
  deleting a note pauses the questions derived from it.

### 🧠 Personalised, evidence-based review

- **Per-learner spaced repetition.** Every learning objective has its own schedule,
  driven by the *verified* outcome of each review cycle, not by self-rating. Fixing
  a mistake right after a hint does not erase the original mistake.
- **Daily route planner.** A deterministic planner builds a 10- or 15-minute session
  from overdue objectives, caps new material, and saves the route so a session can
  be paused and resumed.
- **Only what you've learned.** Objectives unlock only after their prerequisite
  lessons are completed.
- **Transfer checks.** Voluntary practice on a new, previously unseen example
  measures whether knowledge carries over, without shifting the daily schedule.
- **Honest metrics.** Independent accuracy counts only first attempts made without a
  hint or revealed answer. "No data" is shown as no data, never as zero or 100%.
- **Readiness score.** Combines practice, quizzes, retention and interview prep
  into one job-readiness indicator with a per-module breakdown.

### 🧪 Safe code execution

Learner code runs in a **separate sandbox service** that has no secrets, no network and
no Docker socket. The API never executes learner code itself. New code checks use
server-side tests; if the sandbox is unavailable, that is recorded as a technical
failure, not as a wrong answer.

### 🛠 Engineering

- Modular monolith: FastAPI + async SQLAlchemy 2 + Alembic, Next.js 16 App Router +
  React 19 + Tailwind 4 + CodeMirror 6.
- **160+ automated backend tests** (pytest), Playwright end-to-end specs for the
  review flow, Ruff and strict TypeScript.
- Production guard rails: the API refuses to start in `production` with default
  secrets, demo login or private AI endpoints enabled.
- Features are written spec-first: see [`specs/`](specs) for the specification, research,
  data model and task breakdown behind each major feature.

## Architecture

```mermaid
flowchart LR
    U[Learner] --> W[Next.js 16 web app]
    W --> A[FastAPI API]
    A --> DB[(PostgreSQL + pgvector<br/>or SQLite for local use)]
    A --> S[Isolated Python sandbox<br/>no network, no secrets]
    A --> L[Any OpenAI-compatible LLM<br/>hosted or local]
    C[YAML curriculum<br/>+ review bank] -->|validated & synced| A
```

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Project status

Career Path is at **v0.1 alpha**. The full loop (learn, practise, review, get
graded, track progress) works locally. What is not done yet:

- The evidence-based review bank is published for **Python Core lessons 1–9**; the
  other modules are drafted and waiting for editorial review and a learner pilot.
- The new review workflow is behind the `RETENTION_ENABLED` flag (off by default).
- Learner-facing progress reports are still rule-based; LLM-written reports are planned.
- No hosted public instance yet. You run it locally or with Docker Compose.
- The interface and content are Ukrainian-only for now.

## Where it's going

This is the beginning. Highlights from the [roadmap](ROADMAP.md):

- 🌍 **Every language.** Full i18n of the interface and a content pipeline for
  translating and localising courses, starting with English, then opening
  community translations.
- 🎯 **Fully AI-personalised learning paths.** A learner model built from verified
  evidence that adapts pace, difficulty, explanations and the order of topics to
  each person, and generates targeted practice for their specific gaps.
- 🧑‍🏫 **AI tutor that teaches, not tells.** Socratic, step-by-step guidance and
  code review grounded in the learner's own history.
- 📚 **More tracks.** Frontend, data, DevOps and other languages on the same engine,
  plus tools that help authors create and review courses.
- ☁️ **Hosted version and self-hosting guide**, so anyone can use it without setup.

## Quick start

**Docker (recommended)**

```bash
cp .env.example .env
docker compose up --build
```

Web app: <http://localhost:3000> · API docs: <http://localhost:8000/docs>

**Local development** (macOS / Linux): `./start.sh` starts the sandbox, API and web
app. On Windows, use `start.bat`. Manual setup:

```bash
# API
cd apps/api && uv sync --all-extras && uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000

# Web
cd apps/web && npm install && npm run dev
```

The API creates and seeds a local SQLite database (`apps/api/career.db`) on first start.
To use the AI features, open **Settings** in the app and point it at any
OpenAI-compatible endpoint.

## Contributing

There is a lot to build, and help is welcome: code, course content, translations,
UX and learning-science feedback. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and
the [roadmap](ROADMAP.md). Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
