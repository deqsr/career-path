# Roadmap

Career Path is in **alpha**. This roadmap is a statement of direction, not a
promise of dates. Items move as we learn from real learners. Ideas and pull
requests are welcome; open an issue to discuss anything here.

Legend: ✅ done · 🚧 in progress · 🔜 next · 💡 exploring

---

## v0.1 alpha: the core loop ✅

- ✅ 9-module Python Backend curriculum: 91 lessons, 189 tasks, 330 hints
- ✅ Step-by-step lesson viewer with micro-exercises
- ✅ Task workspace: CodeMirror editor, isolated sandbox, acceptance criteria, hint ladder
- ✅ Context-aware AI mentor with RAG over course content (e5 embeddings + pgvector)
- ✅ Bring-your-own OpenAI-compatible model with fallback chain
- ✅ Evidence-based spaced repetition with a daily 10/15-minute route planner
- ✅ Rubric-bound AI grading that must quote evidence from the answer
- ✅ AI-drafted, learner-approved questions from personal notes
- ✅ Quizzes, diagnostic quiz, interview-prep bank, readiness score
- ✅ Production guard rails, spec-first development (`specs/001–003`)

## v0.2: content and first learners 🚧

- 🚧 Editorial review of the review bank for all modules (Python Core 1–9 done)
- 🔜 Learner pilot with 7- and 21-day delayed recall measurements
- 🔜 Sandbox-backed code checks enabled by default
- 🔜 Smooth onboarding: diagnostic placement into the right module
- 🔜 One-command self-hosting guide and a public demo instance

## v0.3: every language 🌍

- 🔜 Full interface internationalisation (i18n), English first
- 🔜 Content translation pipeline: per-locale YAML, review status per translation
- 💡 AI-assisted first-draft translation with mandatory human review
- 💡 Community translation workflow and locale maintainers

## v0.4: fully AI-personalised learning 🎯

- 🔜 Learner model built only from verified evidence (accuracy, latency, transfer, forgetting)
- 🔜 Adaptive path: topic order, pace and difficulty chosen per learner
- 🔜 Targeted practice generated for each learner's specific gaps, checked by tests
- 🔜 Explanations adapted to the learner's background and preferred style
- 🔜 LLM-written progress reports grounded in the evidence log (replacing rule-based ones)
- 💡 Socratic tutor mode: guides with questions instead of giving answers
- 💡 AI code review of task submissions, grounded in the learner's history

## v0.5+: beyond one track 📚

- 💡 New tracks on the same engine: frontend, data, DevOps, other programming languages
- 💡 Authoring tools: course editor, validation and preview for content authors
- 💡 Mentor/teacher dashboard for classrooms and bootcamps
- 💡 Mobile-friendly review sessions and offline mode
- 💡 Open learning-analytics dataset (opt-in, anonymised) for learning-science research

---

### Principles that won't change

1. **Only verified evidence counts as knowledge.** Clicks and self-ratings never do.
2. **AI must be accountable.** Grades quote evidence; drafts are reviewed; keys stay with the learner.
3. **Untrusted code and text stay isolated.** Sandbox for code, prompt-injection defences for text.
4. **Open by default.** MIT-licensed code, content reviewable through pull requests.
