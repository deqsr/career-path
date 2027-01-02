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
> **This is an early alpha, not a release.** Learning, practice and evidence-based review are
> implemented for local development. Editorial review, learner-pilot validation and
> deployment are still in progress. Expect breaking changes. See [Project status](#project-status).

## Highlights

- **AI grades that quote their evidence.** No quote from the learner's answer, no credit.
- **Mastery you cannot click through.** Hints and self-ratings never count as success.
- **Runs on your own model**, hosted or local; your key is never stored on the server.
- **Untrusted code is isolated** in a separate sandbox with no network and no secrets.
- **Content as code:** 96 lessons in reviewable YAML, changed through pull requests.

📖 [Self-hosting](docs/SELF_HOSTING.md) · [Learning with Codex & ChatGPT](docs/guides/ai-coding-assistants.md) (Ukrainian) · [From an AI-assisted bug fix to a portfolio and interview](docs/guides/ai-assisted-job-ready-workflow.md) (Ukrainian)

## Try a review before signing up

The public landing page includes a short, synthetic code-review scenario. The
screenshot shows a repeated request producing two reservations instead of one,
and the feedback after choosing to request a correction. This is an authored
browser-only demo, not a live AI verdict, learner code execution or mastery score.

![Career Path public review demo: expected one reservation, actual two, correction requested](docs/screenshots/public-review-demo-en.webp)

<details>
<summary>Watch the 9.5-second demo loop</summary>

![Four browser states: run the scenario, see two reservations, accept incorrectly, then request a correction](docs/screenshots/public-review-demo-en.gif)

The replay uses four actual captures of the public page. It shows the simulated
check failing, the warning when accepting the change, and the guidance after
requiring a correction. No account or model call is involved.

</details>

After starting the app locally, open `/review-challenge` for additional authored
review cases. No sign-up, model call or mastery score is required for these cases.

## Inside the learning platform

Actual UI captures from a disposable local sample profile with the first
lesson marked complete to make review available. The displayed completion and
XP are **illustrative, not a real learner's verified knowledge**. English
navigation is shown; authored learning content falls back to Ukrainian where
reviewed English content is unavailable.

<details>
<summary>Dashboard · Lesson · Task workspace · Review session (4 screenshots)</summary>

**Dashboard** — practice routes and a synthetic code-review example.

![Sample dashboard showing AI practice workflows and the code-review lab](docs/screenshots/sample-dashboard-en.webp)

**Lesson viewer** — Python fundamentals, step navigation and authored theory.

![Sample Python lesson showing its steps and Ukrainian source text in the English interface](docs/screenshots/sample-lesson-en.webp)

**Task workspace** — authored problem statement, starter code and editor;
no learner code was executed.

![Sample task workspace with a pricing calculation exercise, starter code and output pane](docs/screenshots/sample-task-en.webp)

**Review session** — an authored recall prompt before answering; no answer
or mastery result is attributed to a real learner.

![Sample active review question with answer options and independent-recall guidance](docs/screenshots/sample-review-en.webp)

</details>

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
| **96 lessons, 340 steps** | Theory in small steps, with code examples and micro-exercises |
| **195 practice tasks** | Business-framed tasks with acceptance criteria and starter code |
| **329 progressive task hints** | Hint 1 → 2 → 3, so help is given without spoiling the solution |
| **145 authored quiz questions, 58 interview questions** | Module quizzes, a diagnostic quiz and an interview-prep bank with hidden model answers |

Content lives in versioned YAML (`apps/api/app/content/`), is validated by scripts,
and is synced into the database on start, so lessons can be reviewed and changed
through pull requests like code.

### 🤖 AI that is useful *and* accountable

- **Context-aware AI mentor.** The learner can explicitly attach relevant lesson/task context
  and choose what to include in a request. When a model is configured, answers are
  grounded in the course itself through **retrieval-augmented generation** over the
  knowledge base, using multilingual `e5-small` embeddings and `pgvector` cosine
  search, with a lexical fallback when embeddings are unavailable. Without a configured model,
  the mentor clearly labels rule-based guidance.
- **Bring your own model.** Supports configured OpenAI-compatible endpoints, subject to endpoint policy.
  The key stays in active browser-session memory; it is not persisted in browser storage,
  the database or logs. Private network
  endpoints are blocked in production to prevent SSRF.
- **Rubric-bound AI grading of open answers.** Short answers are graded against the
  author's rubric criterion by criterion (`met / partial / missed`). For every
  criterion marked as met, the model has to **quote the exact part of the learner's
  answer** supporting the criterion. A quote is evidence, not a guarantee of perfect
  judgement; the grader is checked against labelled examples. AI requests involving
  learner answers require explicit consent.
- **Questions from your own notes.** Learners keep private Markdown notes. On
  request, the AI drafts recall questions and topic quizzes from them; the learner
  reviews and approves every draft before it goes into their rotation. Editing or
  deleting a note pauses the questions derived from it.

### AI-assisted development practice

The signed-in AI Workbench (`/ai-workbench`), Debugging Lab (`/debugging-lab`),
review-readiness board (`/review-readiness`) and parallel-agent planner (`/agent-plan`)
help learners define scoped tasks, make claims explicit, record checks and prepare
handoffs. They do not certify a change as safe to ship. The curriculum covers model
comparison, minimal context, release evidence, rollback and mixed-client compatibility.
See the [agent task brief guide](docs/guides/ai-agent-task-brief.md).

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
- **Evidence and progress reports.** Explore independently verified attempts, observed
  review priorities and descriptive revisit comparisons. Rule-based summaries and
  optional evidence-grounded AI reports distinguish missing evidence; neither course
  completion nor a report certifies job readiness.

### 🧪 Safe code execution

In the Docker preview, learner code runs in a **separate sandbox service** with no
network or Docker socket and no learner/provider secrets. The legacy host runner is
not an isolation boundary. The API never executes learner code itself. New code checks use
server-side tests; if the sandbox is unavailable, that is recorded as a technical
failure, not as a wrong answer.

### 🛠 Engineering

- Modular monolith: FastAPI + async SQLAlchemy 2 + Alembic, Next.js 16 App Router +
  React 19 + Tailwind 4 + CodeMirror 6.
- Automated backend tests (pytest), Playwright end-to-end specs, Ruff and strict
  TypeScript. See [AGENTS.md](AGENTS.md) for local checks; build, pilot and deployment
  must be verified separately.
- Production guard rails: the API refuses to start in `production` with default
  secrets, demo login or private AI endpoints enabled.
- Features are written spec-first: see [`specs/`](specs) for the specification, research,
  data model and task breakdown behind each major feature.

## Architecture

```mermaid
flowchart LR
    U[Learner] --> W[Next.js 16 web app]
    W --> A[FastAPI API]
    A --> DB[(PostgreSQL + pgvector)]
    A --> S[Isolated Python sandbox<br/>no network, no secrets]
    A --> L[Any OpenAI-compatible LLM<br/>hosted or local]
    C[YAML curriculum] -->|validated & synced| A
    R[Canonical review bank] -->|explicit publication| A
```

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Project status

Career Path is in **alpha**. The local learning loop is implemented; review and
model features depend on configuration. Current limits:

- The canonical review bank covers **91 of 96 lessons** (278 objectives, 559 items).
  Only 55 YAML items for Python Core 1–9 are marked `published`; publication into a
  database is separate. AI lessons 10–14 have [15 objectives and 30 proposed items](docs/review-drafts/ai-backend.yaml)
  in a non-runtime editorial draft, unavailable until independently reviewed and published.
- The new review workflow is behind the `RETENTION_ENABLED` flag (off by default).
- Rule-based reports and optional configured-model reports grounded in the evidence log
  are available; learner-pilot and model-quality validation remain open.
- No hosted public instance or public learner pilot is announced here. Use the local
  installation or Docker Compose.
- The interface offers Ukrainian and English; the authored curriculum source is
  Ukrainian. English lesson/statement/assessment translations remain editorial drafts;
  runtime falls back to source unless independently reviewed.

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

**Private local Docker preview (recommended)**

Use Docker Compose 2.24.4+, Bash and Python 3. From the repository root:

```bash
[ -f .env ] || cp .env.example .env
bash scripts/local_preview.sh --check
bash scripts/local_preview.sh --start
```

Review the development settings first. The check does not start or build anything;
`--start` explicitly builds/runs the separate local preview. Register a local account at
<http://localhost:3000/register>. Web and API ports are bound to loopback; the database
has no published port and the Docker sandbox is network-disabled. In another terminal:

```bash
bash scripts/local_preview.sh --status
```

This reports basic local readiness only, not signup, persistence, learner code or AI
verification. To try a no-key learning path, start at the [local landing page](http://localhost:3000/)
and follow the [first-run walkthrough](docs/SELF_HOSTING.md#first-learning-session-no-model-key-needed).
Ctrl+C stops the foreground preview. The plain `docker-compose.yml`
starts development servers and publishes host ports; it is **not** a public deployment.

**Manual local development** (not isolated runner verification):

Provision a private PostgreSQL database with pgvector first; see the
[database setup and legacy-data handoff](docs/SELF_HOSTING.md#postgresql-database).
Review `apps/api/.env.example` and configure `apps/api/.env` or `DATABASE_URL`
for that intended database before running migrations. Never overwrite an existing
SQLite file or point this development procedure at production.

```bash
# API, in one terminal, after configuring the intended PostgreSQL database
cd apps/api && uv sync --all-extras && uv run alembic upgrade head
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Web, in another terminal from the repository root
cd apps/web && npm install
npm exec --offline -- next dev --webpack --hostname 127.0.0.1 --port 3000
```

The API uses PostgreSQL + pgvector and seeds the curriculum after checking
that Alembic is at the current revision. SQLite is only supported by isolated
explicit test fixtures; old `career.db` files are not converted on startup.
These manual commands bind both services to loopback and do not start an isolated
runner. Do not replace the web command with bare `npm run dev`: that script binds
to all host interfaces for container development. The legacy `start.sh` (macOS/Linux)
and `start.bat` (Windows) may fetch and pull Git updates and only announce startup,
not verified service health. The shell script may start a host runner when an existing
API virtual environment is available; the Windows script does not start the runner.
Do not use either script as an isolation boundary or as a reproducible release check.

For AI features, configure an allowed OpenAI-compatible endpoint in Settings.
See [Self-hosting](docs/SELF_HOSTING.md) and the
[read-only production preflight](docs/production-preflight.md) before planning a release.
No production Compose configuration or public deployment is supplied by this quick start.

## Contributing

There is a lot to build, and help is welcome: code, course content, translations,
UX and learning-science feedback. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and
the [roadmap](ROADMAP.md). Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
