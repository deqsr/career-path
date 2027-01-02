# Roadmap

Career Path is in **alpha**. This roadmap is a statement of direction, not a
promise of dates. Items move as we learn from real learners. Ideas and pull
requests are welcome; open an issue to discuss anything here.

Legend: ✅ done · 🚧 in progress · 🔜 next · 💡 exploring

---

## v0.1 alpha: the core loop ✅

- ✅ 9-module Python Backend curriculum: 96 lessons, 195 tasks, 329 task hints
- ✅ Step-by-step lesson viewer with micro-exercises
- ✅ Task workspace: CodeMirror editor, isolated sandbox, acceptance criteria, hint ladder
- ✅ Context-aware AI mentor with RAG over course content (e5 embeddings + pgvector)
- ✅ Bring-your-own OpenAI-compatible model with fallback chain
- ✅ Evidence-based spaced repetition with a daily 10/15-minute route planner
- ✅ Rubric-bound AI grading that must quote evidence from the answer
- ✅ AI-drafted, learner-approved questions from personal notes
- ✅ Quizzes, diagnostic quiz, interview-prep bank and evidence history
- ✅ Production guard rails, spec-first development (`specs/001–003`)

## v0.2: content and first learners 🚧

- 🚧 Editorial review of the canonical bank (91/96 lessons; 55 YAML items for Python Core 1–9 marked published). Five AI lessons have a separate 30-item non-runtime editor draft; no new publication.
- 🔜 Learner pilot with 7- and 21-day delayed recall measurements (measurement tools exist; actual pilot pending)
- 🔜 Sandbox-backed code checks enabled by default
- 🚧 Smooth onboarding: diagnostic placement implemented; learner usability validation pending
- 🚧 Self-hosting guide and local public review challenge implemented; hosted public instance not announced

## v0.3: every language 🌍

- 🚧 Ukrainian/English interface in core surfaces; complete coverage and review pending
- 🚧 Per-locale YAML and reviewed-only display gates implemented; English course translation remains draft pending review
- 💡 AI-assisted first-draft translation with mandatory human review
- 💡 Community translation workflow and locale maintainers

## v0.4: fully AI-personalised learning 🎯

- 🚧 Learner model and evidence explorer based on verified evidence (accuracy, latency, transfer, delayed revisit); pilot validation pending
- 🚧 Adaptive route recommendations and workload guidance; difficulty calibration and full adaptation pending
- 🚧 Authored gap-targeted practice and explicit self-check; generated code tasks with validated tests remain next
- 🚧 Mentor response style/language and contextual guidance; broader learner-background adaptation pending
- 🚧 Optional evidence-grounded configured-model reports, with truthful rule-based fallback; pilot and quality validation pending
- 🚧 Socratic tutor mode available; learner validation pending
- 🚧 Advisory AI task-submission review with explicit consent; human review and verification remain necessary

## v0.5+: beyond one track 📚

- 💡 New tracks on the same engine: frontend, data, DevOps, other programming languages
- 🚧 Read-only course authoring and source translation/review draft inspection implemented; full course editor remains exploratory
- 💡 Mentor/teacher dashboard for classrooms and bootcamps
- 💡 Mobile-friendly review sessions and offline mode
- 💡 Open learning-analytics dataset (opt-in, anonymised) for learning-science research

---

### Principles that won't change

1. **Only verified evidence counts as knowledge.** Clicks and self-ratings never do.
2. **AI must be accountable.** Grades quote evidence; drafts are reviewed; keys stay with the learner.
3. **Untrusted code and text stay isolated.** Sandbox for code, prompt-injection defences for text.
4. **Open by default.** MIT-licensed code, content reviewable through pull requests.
