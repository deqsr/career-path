"use client";

import * as React from "react";
import Link from "next/link";
import { isInterviewOffline, useInterviewOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/api";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { interviewDraftKey, useInterviewDraftIdentity } from "./draftIdentity";
import { PracticeHandoff } from "./PracticeHandoff";
import { AnswerReflection } from "./AnswerReflection";
import { DraftRecovery } from "./DraftRecovery";
import { RevisitQueue } from "./RevisitQueue";
import { FollowUpRound } from "./FollowUpRound";
import { chooseBlindQuestion, unseenQuestionIds } from "./blindDrill";
import type { InterviewQuestion } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Brain,
  Search,
  Eye,
  EyeOff,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  Award,
  Building2,
  Check,
  Zap,
  Target,
} from "lucide-react";

const CATEGORIES = [
  { id: "all", label: "Усі теми" },
  { id: "python", label: "Python Core 3.14" },
  { id: "sql", label: "PostgreSQL & Бази даних" },
  { id: "web", label: "FastAPI & Web Архітектура" },
  { id: "async", label: "AsyncIO & Concurrency" },
  { id: "system-design", label: "System Design & DevOps" },
];

const EN_CATEGORY: Record<string, string> = {
  "all": "All topics",
  "python": "Python Core 3.14",
  "sql": "PostgreSQL & Databases",
  "web": "FastAPI & Web Architecture",
  "async": "AsyncIO & Concurrency",
  "system-design": "System Design & DevOps"
};
const GRADES = [
  { id: "all", label: "Всі рівні" },
  { id: "Junior", label: "Junior" },
  { id: "Strong Junior", label: "Strong Junior" },
];

type SimulatorState = {
  [questionId: string]: {
    isActive: boolean;
    timeLeft: number;
    deadline: number | null;
    isFinished: boolean;
    pausedBecauseHidden?: boolean;
  };
};

const ROUND_SECONDS = 120;
const MAX_DRAFT = 8000;
const DEFAULT_CHECKS = ["Я назвав головну ідею.", "Я пояснив її на конкретному прикладі.", "Я назвав обмеження або спосіб перевірки."];

const FOLLOW_UP: Record<string, string> = {
  python: "Колега запропонував коротше рішення від ШІ. Який граничний випадок ви перевірите, перш ніж його прийняти?",
  sql: "Як перевірите, що запропонована оптимізація запиту не змінює результат і справді працює швидше?",
  web: "Що побачить клієнт, якщо залежний сервіс не відповість? Як це перевірити?",
  async: "Що станеться, якщо одна конкурентна операція завершиться помилкою або її буде скасовано?",
  "system-design": "Яка частина першою перестане справлятися з навантаженням і яким вимірюванням ви це перевірите?",
};

const EN_FOLLOW_UP: Record<string, string> = {
  "python": "A colleague suggests a shorter AI-written solution. Which edge case would you verify before accepting it?",
  "sql": "How would you verify a query optimization preserves results and is actually faster?",
  "web": "What does the client see if a dependency does not respond, and how would you verify that?",
  "async": "What happens if a concurrent operation fails or is cancelled?",
  "system-design": "Which component would fail under load first, and how would you measure it?"
};

function readDrafts(key: string | null): Record<string, string> {
  if (!key) return {};
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value)
      .filter((pair): pair is [string, string] => typeof pair[1] === "string" && !!pair[1])
      .map(([id, text]) => [id, text.slice(0, MAX_DRAFT)]));
  } catch { return {}; }
}

function secondsRemaining(deadline: number) {
  return Math.min(ROUND_SECONDS, Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
}

export default function InterviewsPage() {
  const epoch = useAuthStore(state => state.sessionEpoch);
  const identity = useInterviewDraftIdentity();
  const { locale } = useTranslation();
  if (identity?.state === "changed") return (
    <p role="alert" className="p-4 text-sm text-stone-600">
      {locale === "en" ? "This account could not be confirmed. " : "Не вдалося підтвердити цей акаунт. "}
      <Link href="/login" className="underline">{locale === "en" ? "Sign in again." : "Увійдіть знову."}</Link>
    </p>
  );
  if (!identity) return (
    <p role="status" className="p-4 text-sm text-stone-600">
      {locale === "en" ? "Checking this login session before opening private practice drafts…" : "Перевіряємо поточний вхід перед відкриттям приватних чернеток практики…"}
    </p>
  );
  return <InterviewBank key={epoch} epoch={epoch} ownerId={identity.state === "verified" ? identity.ownerId : null} />;
}

function InterviewBank({ epoch, ownerId }: { epoch: number; ownerId: string | null }) {
  const draftKey = interviewDraftKey(ownerId, epoch);
  const { locale } = useTranslation();
  const offline = useInterviewOffline();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [drafts, setDrafts] = React.useState(() => readDrafts(draftKey));
  const [draftStorageOk, setDraftStorageOk] = React.useState(true);
  const [saveStatus, setSaveStatus] = React.useState<Record<string, "saving" | "failed">>({});
  const [attemptedRating, setAttemptedRating] = React.useState<Record<string, number>>({});
  const pending = React.useRef(new Set<string>());
  const [checks, setChecks] = React.useState<Record<string, number[]>>({});
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [loadedFilter, setLoadedFilter] = React.useState<{ category: string; grade: string } | null>(null);
  const [needsRefresh, setNeedsRefresh] = React.useState(false);
  React.useEffect(() => { if (offline) setNeedsRefresh(true); }, [offline]);
  const [reload, setReload] = React.useState(0);
  const [questions, setQuestions] = React.useState<(InterviewQuestion & { interview_text_locale?: string })[]>([]);
  const [selectedCategory, setSelectedCategory] = React.useState("all");
  const [selectedGrade, setSelectedGrade] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [revealedIds, setRevealedIds] = React.useState<Record<string, boolean>>({});
  const [practicedData, setPracticedData] = React.useState<
    Record<string, { rating: number; done: boolean }>
  >({});
  // The existing per-attempt result resets on retry; retain a separate,
  // visit-only reminder for the learner's last acknowledged self-rating.
  const [lastRatings, setLastRatings] = React.useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = React.useState(true);
  const [simulators, setSimulators] = React.useState<SimulatorState>({});
  const [blindId, setBlindId] = React.useState<string | null>(null);
  const bankHeadingRef = React.useRef<HTMLHeadingElement>(null);
  const restoreBankFocus = React.useRef(false);
  React.useEffect(() => {
    if (blindId === null && restoreBankFocus.current) {
      restoreBankFocus.current = false;
      bankHeadingRef.current?.focus();
    }
  }, [blindId]);
  const focusIntent = React.useRef<{ id: string; target: "answer" | "reflection" } | null>(null);
  React.useEffect(() => {
    const intent = focusIntent.current;
    if (!intent) return;
    const target = document.getElementById(`${intent.target}-${intent.id}`);
    focusIntent.current = null;
    target?.focus();
  }, [simulators, revealedIds]);

  React.useEffect(() => {
    let active = true;
    if (!isCurrentAuthSession(epoch) || isInterviewOffline()) { setLoadFailed(true); setIsLoading(false); return; }
    setIsLoading(true);
    setLoadFailed(false);
    api.getInterviewQuestions(
      selectedCategory === "all" ? undefined : selectedCategory,
      selectedGrade === "all" ? undefined : selectedGrade,
      locale
    )
      .then((data) => {
        if (!active || !isCurrentAuthSession(epoch)) return;
        if (!Array.isArray(data)) { setLoadFailed(true); return; }
        setQuestions(data);
        setLoadedFilter({ category: selectedCategory, grade: selectedGrade });
        setNeedsRefresh(isInterviewOffline());
      })
      .catch(() => { if (active) setLoadFailed(true); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [selectedCategory, selectedGrade, reload, epoch, locale]);

  const updateDraft = (id: string, value: string) => {
    if (!isCurrentAuthSession(epoch)) return;
    const next = { ...drafts, [id]: value };
    if (!value) delete next[id];
    setDrafts(next);
    try {
      const currentKey = interviewDraftKey(ownerId, epoch);
      if (currentKey) sessionStorage.setItem(currentKey, JSON.stringify(next));
      setDraftStorageOk(!!currentKey);
    } catch { setDraftStorageOk(false); }
  };

  // Global interval timer for all active running simulators
  React.useEffect(() => {
    const interval = setInterval(() => {
      setSimulators((prev) => {
        let changed = false;
        const next: SimulatorState = { ...prev };

        for (const [qId, sim] of Object.entries(prev)) {
          if (sim.deadline === null) continue;
          const remaining = secondsRemaining(sim.deadline);
          if (remaining !== sim.timeLeft) {
            changed = true;
            next[qId] = { ...sim, timeLeft: remaining,
              deadline: remaining ? sim.deadline : null, isFinished: remaining === 0 };
          }
        }

        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const startSimulator = (id: string) => {
    if (!isCurrentAuthSession(epoch) || pending.current.has(id)) return;
    focusIntent.current = { id, target: "answer" };
    setSimulators((prev) => ({ ...prev, [id]: {
      isActive: true, timeLeft: ROUND_SECONDS,
      deadline: Date.now() + ROUND_SECONDS * 1000, isFinished: false,
    } }));
    // Give both standard and blind rounds a chance to reflect before
    // looking at the reference. Neither timer expiration nor finishing
    // implicitly reveals the solution.
    setRevealedIds(prev => ({ ...prev, [id]: false }));
    setPracticedData((prev) => { const next = { ...prev }; delete next[id]; return next; });
    setSaveStatus((prev) => { const next = { ...prev }; delete next[id]; return next; });
    setAttemptedRating((prev) => { const next = { ...prev }; delete next[id]; return next; });
    setChecks((prev) => ({ ...prev, [id]: [] }));
  };

  const toggleTimer = (id: string) => {
    setSimulators((prev) => {
      const cur = prev[id];
      if (!cur || cur.isFinished) return prev;
      const timeLeft = cur.deadline === null ? cur.timeLeft : secondsRemaining(cur.deadline);
      return { ...prev, [id]: { ...cur, timeLeft, isFinished: !timeLeft, pausedBecauseHidden: false,
        deadline: cur.deadline === null && timeLeft ? Date.now() + timeLeft * 1000 : null } };
    });
  };

  const finishSimulator = (id: string) => {
    focusIntent.current = { id, target: "reflection" };
    setSimulators((prev) => {
      const cur = prev[id];
      if (!cur) return prev;
      return { ...prev, [id]: { ...cur, isFinished: true, deadline: null,
        timeLeft: cur.deadline === null ? cur.timeLeft : secondsRemaining(cur.deadline) } };
    });
  };

  const handleSelfRating = async (id: string, rating: number) => {
    const sim = simulators[id];
    if (!isCurrentAuthSession(epoch) || isInterviewOffline() || !sim?.isFinished || ROUND_SECONDS - sim.timeLeft < 5 || pending.current.has(id) || practicedData[id]?.done) return;
    pending.current.add(id);
    setAttemptedRating((prev) => ({ ...prev, [id]: rating }));
    setSaveStatus((prev) => ({ ...prev, [id]: "saving" }));
    try {
      const receipt = await api.practiceInterviewQuestion(id, {
        duration_seconds: ROUND_SECONDS - sim.timeLeft,
        self_rating: rating,
      });
      if (!isCurrentAuthSession(epoch)) return;
      if (receipt.status !== "ok" || receipt.question_id !== id || receipt.self_rating !== rating) {
        throw new Error("Unconfirmed self-rating");
      }
      setLastRatings(prev => ({ ...prev, [id]: rating }));
      setPracticedData((prev) => ({ ...prev, [id]: { rating, done: true } }));
      setSaveStatus((prev) => { const next = { ...prev }; delete next[id]; return next; });
    } catch {
      setSaveStatus((prev) => ({ ...prev, [id]: "failed" }));
    } finally { pending.current.delete(id); }
  };

  const filteredQuestions = React.useMemo(() => questions.filter((q) => {
    const matchesSearch =
      q.question.toLowerCase().includes(search.toLowerCase()) ||
      q.model_answer.toLowerCase().includes(search.toLowerCase()) ||
      q.category.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  }), [questions, search]);

  const draftCount = Object.values(drafts).filter(Boolean).length;
  const visibleDrafts = filteredQuestions.filter(q => Object.hasOwn(drafts, q.id) && !!drafts[q.id]);

  const openDraft = (id: string) => {
    if (!isCurrentAuthSession(epoch) || pending.current.has(id) || !drafts[id] ||
        !visibleDrafts.some(q => q.id === id)) return;
    // A recovery shortcut is navigation, not a new attempt. Leave an already
    // open timer, feedback and reflection intact.
    if (simulators[id]?.isActive) {
      document.getElementById(`answer-${id}`)?.focus();
      return;
    }
    focusIntent.current = { id, target: "answer" };
    setSimulators(prev => ({ ...prev, [id]: {
      isActive: true, timeLeft: ROUND_SECONDS, deadline: null, isFinished: false,
    } }));
    setRevealedIds(prev => ({ ...prev, [id]: false }));
  };

  const findAllQuestions = () => {
    if (!isCurrentAuthSession(epoch) || isInterviewOffline()) return;
    // Use the existing user-selected filter flow; no requests by individual draft or rating ID.
    setSearch("");
    setSelectedCategory("all");
    setSelectedGrade("all");
  };

  const ratedCount = Object.keys(lastRatings).length;
  const revisitCount = Object.values(lastRatings).filter(rating => rating <= 1).length;
  const visibleRevisits = filteredQuestions
    .filter(q => Object.hasOwn(lastRatings, q.id) && lastRatings[q.id] <= 1)
    .map(q => ({
      id: q.id,
      question: q.question,
      rating: lastRatings[q.id],
      continuing: !!simulators[q.id] && (!simulators[q.id].isFinished || !practicedData[q.id]?.done),
      busy: saveStatus[q.id] === "saving",
    }))
    .sort((a, b) => a.rating - b.rating);

  const revisitQuestion = (id: string) => {
    const target = visibleRevisits.find(q => q.id === id);
    if (!target || !isCurrentAuthSession(epoch) || pending.current.has(id)) return;
    if (target.continuing) {
      const section = simulators[id]?.isFinished ? "reflection" : "answer";
      document.getElementById(`${section}-${id}`)?.focus();
      return;
    }
    startSimulator(id);
  };

  const unseenIds = unseenQuestionIds(filteredQuestions, { simulators, revealed: revealedIds, drafts });
  const loadedSelection = !!loadedFilter && loadedFilter.category === selectedCategory && loadedFilter.grade === selectedGrade;
  const blindSimulator = blindId ? simulators[blindId] : undefined;
  const runningTimer = Object.values(simulators).some(sim => sim.deadline !== null);
  const canDraw = !isLoading && loadedSelection && unseenIds.length > 0 && !runningTimer
    && (!blindId || (!!blindSimulator?.isFinished && saveStatus[blindId] !== "saving"));
  const visibleQuestions = React.useMemo(() => blindId ? questions.filter(q => q.id === blindId) : filteredQuestions,
    [blindId, questions, filteredQuestions]);
  const visibleQuestionIds = React.useMemo(() => new Set(visibleQuestions.map(q => q.id)), [visibleQuestions]);

  // A filtered-out question has no timer controls. Freeze its actual remaining
  // time when it disappears, without ending the attempt or resuming it later.
  React.useLayoutEffect(() => {
    setSimulators(prev => {
      let next = prev;
      for (const [id, sim] of Object.entries(prev)) {
        if (sim.deadline === null || visibleQuestionIds.has(id)) continue;
        const remaining = secondsRemaining(sim.deadline);
        if (next === prev) next = { ...prev };
        next[id] = { ...sim, timeLeft: remaining, deadline: null, isFinished: remaining === 0, pausedBecauseHidden: remaining > 0 };
      }
      return next;
    });
  }, [visibleQuestionIds]);
  const hiddenRounds = Object.entries(simulators)
    .filter(([id, sim]) => !visibleQuestionIds.has(id) && !sim.isFinished &&
      (sim.pausedBecauseHidden || sim.timeLeft < ROUND_SECONDS || sim.deadline !== null))
    .map(([id]) => id);
  const loadedHiddenRounds = hiddenRounds.filter(id => questions.some(q => q.id === id));

  const drawBlindQuestion = () => {
    if (!isCurrentAuthSession(epoch) || !canDraw || (blindId && pending.current.has(blindId))) return;
    const id = chooseBlindQuestion(unseenIds);
    if (id === null) return;
    setBlindId(id);
    startSimulator(id);
  };

  const leaveBlindRound = () => {
    // The bank will display the same draft and remaining time. Do not leave
    // a hidden timer running, clear the answer, or submit a self-rating.
    if (blindId) {
      setSimulators(prev => {
        const sim = prev[blindId];
        if (!sim || sim.deadline === null) return prev;
        const remaining = secondsRemaining(sim.deadline);
        return { ...prev, [blindId]: { ...sim, timeLeft: remaining, deadline: null, isFinished: remaining === 0 } };
      });
    }
    restoreBankFocus.current = true;
    setBlindId(null);
  };

  return (
    <div className="w-full min-w-0 max-w-5xl space-y-8 mx-auto">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-indigo-600 mb-2">
          <Brain className="w-5 h-5 text-indigo-600" />
          <span className="text-xs font-bold uppercase tracking-wider">
            {tr("Кар'єрна підготовка до співбесід", "Career interview preparation")}
          </span>
        </div>
        <h1 className="text-2xl break-words sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          {tr("Симулятор та банк технічних запитань", "Technical interview simulator and question bank")}
        </h1>
        <p className="text-stone-600 text-sm sm:text-base mt-2 max-w-3xl leading-relaxed">
          {tr("Практикуйте реальні технічні та поведінкові запитання на посаду Junior / Strong Junior Python Backend.", "Practise technical and behavioural questions for Junior / Strong Junior Python Backend roles.")}
          {tr("Використовуйте 2-хвилинний таймер для формулювання думок, структуруйте відповідь за методом", "Use the 2-minute timer to organize your thoughts and structure answers with")}{" "}
          <strong className="text-stone-900 font-semibold">STAR</strong> {tr("та вивчайте підступні «Red Flags» інтерв'юерів.", "and review interview red flags.")}
        </p>
      </div>
      {offline && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">{tr("Браузер повідомляє про відсутність з’єднання. Завантажені запитання, чернетки, таймер та еталони доступні. Збереження самооцінки й нове завантаження потребують зв’язку; після відновлення повторіть вручну. Нічого не надсилається автоматично.", "Your browser reports no connection. Loaded questions, drafts, timers and references remain available. Saving self-ratings and loading new questions require connectivity; retry manually when connected. Nothing is resubmitted automatically.")}</p>}

      {/* Filter and Search Bar */}
      {!blindId && <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
          {/* Category Pills */}
          <div role="group" aria-label={tr("Теми", "Topics")} className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={selectedCategory === cat.id}
                disabled={offline}
                onClick={() => { if (!isInterviewOffline()) setSelectedCategory(cat.id); }}
                className={`min-h-11 max-w-full break-words px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                  selectedCategory === cat.id
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
                }`}
              >
                {locale === "en" ? EN_CATEGORY[cat.id] ?? cat.label : cat.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label={tr("Пошук запитання чи теми", "Search questions or topics")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr("Пошук запитання чи теми...", "Search questions or topics...")}
              className="min-h-11 w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
          </div>
        </div>

        {/* Grade Filters */}
        <div role="group" aria-label={tr("Грейд", "Level")} className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
          <span className="font-medium text-stone-500">{tr("Грейд:", "Level:")}</span>
          {GRADES.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={selectedGrade === g.id}
              disabled={offline}
              onClick={() => { if (!isInterviewOffline()) setSelectedGrade(g.id); }}
              className={`min-h-11 px-2.5 py-1 rounded-lg font-medium transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                selectedGrade === g.id
                  ? "bg-stone-900 text-white"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200/70"
              }`}
            >
              {g.id === "all" ? tr(g.label, "All levels") : g.label}
            </button>
          ))}
        </div>
      </div>}

      {!blindId && hiddenRounds.length > 0 && <section aria-label={tr("Призупинені раунди поза результатами", "Paused rounds outside results")} className="min-w-0 rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
        <p role="status" className="text-sm font-semibold text-amber-950">
          {tr("Незавершені раунди поза результатами:", "Unfinished rounds outside results:")} {hiddenRounds.length}.
        </p>
        <p className="text-xs text-amber-950">{tr("Коли запитання приховано фільтром, його таймер призупиняється. Поверни запитання й натисни «Продовжити», щоб відновити відлік. Час і чернетка залишаються на цьому візиті.", "When a question is hidden by a filter, its timer is paused. Bring the question back and select Resume to continue counting down. Its remaining time and draft stay available this visit.")}</p>
        <div className="flex flex-wrap gap-2">
          {search && loadedHiddenRounds.length > 0 && <Button type="button" variant="secondary" className="min-h-11 h-auto max-w-full whitespace-normal py-2" onClick={() => { if (isCurrentAuthSession(epoch)) setSearch(""); }}>
            {tr("Показати призупинені раунди в завантажених запитаннях", "Show paused rounds in loaded questions")}
          </Button>}
          {(selectedCategory !== "all" || selectedGrade !== "all") && !offline && <Button type="button" variant="secondary" disabled={isLoading} className="min-h-11 h-auto max-w-full whitespace-normal py-2" onClick={findAllQuestions}>
            {tr("Знайти призупинені раунди в усіх темах", "Find paused rounds across all topics")}
          </Button>}
        </div>
        {loadedHiddenRounds.length < hiddenRounds.length && <p className="text-xs text-amber-950">
          {offline ? tr("Невідображені запитання можна знову завантажити після відновлення зв'язку.", "Unloaded questions can be requested again after reconnecting.")
            : tr("Деякі запитання не завантажені. Повернися до всіх тем або онови запитання.", "Some questions are not loaded. Return to all topics or refresh questions.")}
        </p>}
      </section>}

      {!blindId && <DraftRecovery locale={locale} count={draftCount} questions={visibleDrafts.map(({ id, question }) => ({ id, question }))}
        loading={isLoading} offline={offline}
        filtered={selectedCategory !== "all" || selectedGrade !== "all" || !!search} hasSearch={!!search}
        onOpen={openDraft} onFindAll={findAllQuestions}
        onClearSearch={() => { if (isCurrentAuthSession(epoch)) setSearch(""); }} />}

      {!blindId && <RevisitQueue locale={locale} ratedCount={ratedCount} revisitCount={revisitCount}
        questions={visibleRevisits} filtered={selectedCategory !== "all" || selectedGrade !== "all" || !!search}
        offline={offline} loading={isLoading} onOpen={revisitQuestion} onFindAll={findAllQuestions} />}

      <Card className="p-4 sm:p-5 space-y-3 border-indigo-200 bg-indigo-50">
        <h2 ref={bankHeadingRef} tabIndex={-1} className="font-bold text-stone-900">{tr("Співбесіда наосліп", "Blind interview round")}</h2>
        <p className="text-sm text-stone-700">
          {tr("Випадкове запитання з поточної завантаженої добірки. Еталон приховано навіть після закінчення таймера; відкрийте його окремою дією. Чернетка залишається приватною, самооцінка не підтверджує навичку.",
            "Pick one random question from the loaded selection. Its reference stays hidden even when time runs out; reveal it explicitly. Your draft stays private, and self-rating is not demonstrated skill.")}
        </p>
        <p role="status" className="text-xs text-stone-600">
          {loadedSelection
            ? `${tr("Ще не відпрацьовано чи відкрито за цей візит (без збережених чернеток):", "Not yet practised or revealed this visit (excluding saved drafts):")} ${unseenIds.length}`
            : tr("Дочекайтеся завантаження вибраних фільтрів.", "Wait for the selected filters to load.")}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {blindId ? <>
            <Button variant="secondary" onClick={leaveBlindRound} className="min-h-11">
              {tr("До банку (зберегти чернетку й призупинити таймер)", "Back to bank (keep draft and pause timer)")}
            </Button>
            <Button variant="primary" onClick={drawBlindQuestion} disabled={!canDraw} className="min-h-11">
              {tr("Наступне невідкрите запитання", "Next unseen question")}
            </Button>
          </> : <button type="button" onClick={drawBlindQuestion}
            disabled={!canDraw}
            className="min-h-11 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
            {tr("Почати раунд наосліп", "Start blind round")}
          </button>}
        </div>
        {runningTimer && !blindId && <p className="text-xs text-stone-600">{tr("Призупиніть або завершіть активний таймер перед новим раундом.", "Pause or finish the active timer before starting a blind round.")}</p>}
        {blindId && blindSimulator && !blindSimulator.isFinished && <p className="text-xs text-stone-600">{tr("Завершіть поточну спробу, щоб перейти до наступного запитання.", "Finish the current attempt before moving to the next question.")}</p>}
        {blindId && visibleQuestions.length === 0 && <p role="alert" className="text-sm text-amber-900">{tr("Це запитання більше не завантажене. Поверніться до банку; ваша чернетка не видаляється.", "This question is no longer loaded. Return to the bank; your draft is not deleted.")}</p>}
      </Card>

      {/* Questions List */}
      {(loadFailed || needsRefresh || isLoading || offline) && <Card className="p-4 space-y-2">
        <p role="status" className="text-sm text-stone-600">
          {isLoading ? tr("Завантажуємо запитання…", "Loading questions…") : loadFailed ? tr("Не вдалося завантажити запитання. Чернетки залишаються у вкладці.", "Could not load questions. Drafts remain in this tab.") : tr("Свіжість запитань не підтверджено.", "Question freshness is not confirmed.")}
        </p>
        {loadedFilter && <p className="text-xs text-amber-900">{tr("Показано раніше завантажені запитання.", "Showing previously loaded questions.")}{(loadedFilter.category !== selectedCategory || loadedFilter.grade !== selectedGrade) && (" " + tr("Новий фільтр ще не підтверджено.", "The new filter is not confirmed yet."))}</p>}
        <Button variant="secondary" disabled={offline || isLoading} onClick={() => { if (!isInterviewOffline()) setReload(n => n + 1); }}>{tr("Оновити запитання", "Refresh questions")}</Button>
      </Card>}
      {visibleQuestions.length > 0 ? (
        <div className="space-y-5">
          {visibleQuestions.map((q) => {
            const sim = simulators[q.id];
            const isBlind = blindId === q.id;
            const isRevealed = revealedIds[q.id] === true;
            const rubric = q.key_points?.length ? q.key_points : locale === "en" ? ["I stated the main idea.", "I explained it using a specific example.", "I identified a limitation or verification method."] : DEFAULT_CHECKS;
            const busy = saveStatus[q.id] === "saving";
            const practiced = practicedData[q.id];

            const formatTime = (seconds: number) => {
              const m = Math.floor(seconds / 60);
              const s = seconds % 60;
              return `${m}:${s < 10 ? "0" : ""}${s}`;
            };

            return (
              <Card
                key={q.id}
                className={`min-w-0 p-3 sm:p-6 transition-all border ${
                  sim?.isActive ? "border-indigo-300 ring-2 ring-indigo-50" : "border-stone-200 hover:border-stone-300"
                }`}
              >
                {/* Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">
                      {(locale === "en" ? EN_CATEGORY[q.category] : CATEGORIES.find((c) => c.id === q.category)?.label) || q.category}
                    </Badge>

                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded ${
                        q.grade === "Strong Junior"
                          ? "bg-purple-50 text-purple-700 border border-purple-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {q.grade || "Junior"}
                    </span>

                    <span className="inline-flex min-w-0 max-w-full break-words items-center gap-1 text-xs text-stone-500 bg-stone-50 border border-stone-200/80 px-2 py-0.5 rounded">
                      <Building2 className="w-3 h-3 shrink-0 text-stone-400" />
                      {q.company_type || "Fintech / Product SaaS"}
                    </span>

                    {practiced?.done && (
                      <span className="inline-flex items-center text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        <Check className="w-3 h-3 mr-1" />
                        {tr("Самооцінка:", "Self-rating:")} {practiced.rating}/3
                      </span>
                    )}
                  </div>

                  {/* Top Right Action Tools */}
                  <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                    {!offline && !isBlind && <Link
                      href={`/mentor?prompt=${encodeURIComponent(
                        tr(`Проведи зі мною мок-інтерв'ю на тему: "${q.question}". Запитай мене, оціни мою відповідь та розкажи про пастки.`, `Conduct a mock interview on: "${q.question}". Ask a question, give feedback on my answer and discuss pitfalls.`)
                      )}`}
                      className="inline-flex min-h-11 max-w-full items-center justify-center gap-1 rounded-md px-2.5 py-2 text-center text-xs font-medium text-indigo-600 hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                      {tr("Мок-інтерв'ю з ІІ", "Mock interview with AI")}
                    </Link>}

                    {!sim?.isActive && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => drafts[q.id] ? openDraft(q.id) : startSimulator(q.id)}
                        className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2 text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                      >
                        <Zap className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                        {drafts[q.id] ? tr("Відкрити чернетку", "Open draft") : tr("Симулятор (2 хв)", "Simulator (2 min)")}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Question Title */}
                <h3 className="break-words text-base sm:text-lg font-bold text-stone-900 mb-3 leading-snug">
                  {q.question} <small>{q.interview_text_locale === "en" ? "English" : "Українська"}</small>
                </h3>

                {/* Interactive Simulator Section */}
                {sim?.isActive && (
                  <div className="mb-5 min-w-0 p-3 sm:p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200">
                      <div className="flex min-w-0 items-center gap-2">
                        <div
                          role="timer" aria-live="off" aria-label={tr("Залишок часу", "Time remaining")} className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center font-mono font-bold text-sm border ${
                            sim.timeLeft <= 30
                              ? "bg-rose-50 text-rose-700 border-rose-200 motion-safe:animate-pulse"
                              : "bg-indigo-50 text-indigo-700 border-indigo-200"
                          }`}
                        >
                          {formatTime(sim.timeLeft)}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-stone-900">
                            {tr("Таймер відповіді на співбесіді", "Interview answer timer")}
                          </div>
                          <div role="status" aria-atomic="true" className="text-xs text-stone-500">
                            {sim.deadline !== null
                              ? tr("Час іде — формулюйте структуру відповіді в голос або чернетку", "Timer running — organize your answer aloud or in the draft")
                              : sim.isFinished ? tr("Спробу завершено", "Attempt complete") : tr("Таймер на паузі", "Timer paused")}
                          </div>
                        </div>
                      </div>

                      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleTimer(q.id)}
                          disabled={sim.isFinished}
                          className="h-auto min-h-11 max-w-full whitespace-normal px-2.5 py-2 text-xs text-stone-700 hover:bg-white"
                        >
                          {sim.deadline !== null ? (
                            <>
                              <Pause className="w-3.5 h-3.5 mr-1 text-stone-500" /> {tr("Пауза", "Pause")}
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 mr-1 text-emerald-600" /> {tr("Продовжити", "Resume")}
                            </>
                          )}
                        </Button>

                        {!isBlind && <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startSimulator(q.id)}
                          disabled={busy}
                          className="h-auto min-h-11 max-w-full whitespace-normal px-2.5 py-2 text-xs text-stone-500 hover:text-stone-800"
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1" /> {tr("Нова спроба", "New attempt")}
                        </Button>}

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => finishSimulator(q.id)}
                          disabled={sim.isFinished}
                          className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2 text-xs bg-indigo-600 text-white hover:bg-indigo-700"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" /> {tr("Завершити спробу", "Finish attempt")}
                        </Button>
                      </div>
                    </div>

                    {/* Progress bar of timer */}
                    <div aria-hidden="true" className="w-full bg-stone-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full motion-safe:transition-all duration-1000 ${
                          sim.timeLeft <= 30 ? "bg-rose-500" : "bg-indigo-600"
                        }`}
                        style={{ width: `${(sim.timeLeft / ROUND_SECONDS) * 100}%` }}
                      />
                    </div>

                    {/* Private Draft Area */}
                    <div>
                      <label htmlFor={`answer-${q.id}`} className="block text-xs font-semibold text-stone-700 mb-1.5">
                        {tr("Ваша приватна чернетка / план відповіді (як на білій дошці):", "Your private draft / answer outline:")}
                      </label>
                      <textarea
                        id={`answer-${q.id}`}
                        value={drafts[q.id] ?? ""}
                        maxLength={MAX_DRAFT}
                        onChange={(e) => updateDraft(q.id, e.target.value)}
                        rows={3}
                        placeholder={tr("Наприклад: 1. Визначення та призначення; 2. Кейс з практики; 3. Чому важливо уникати...", "Example: 1. Definition and purpose; 2. A practical case; 3. Why it matters...")}
                        className="w-full min-w-0 max-w-full resize-y p-2.5 bg-white text-stone-900 text-xs font-sans rounded-lg border border-stone-200 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                      />
                      <div className="flex flex-wrap justify-between gap-2 mt-1 text-xs text-stone-500">
                        <span>{draftStorageOk && draftKey ? tr("Чернетка переживе оновлення цієї вкладки. На сервер текст не надсилається.", "Draft survives a refresh of this tab. Text is not sent to the server.") : tr("Текст доступний лише на цій сторінці. Скопіюйте його перед оновленням.", "Text is available only on this page. Copy it before refreshing.")}</span>
                        {drafts[q.id] && <button type="button" className="min-h-11 underline focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={() => { updateDraft(q.id, ""); document.getElementById(`answer-${q.id}`)?.focus(); }}>{tr("Очистити чернетку", "Clear draft")}</button>}
                      </div>
                    </div>
                    <PracticeHandoff
                      epoch={epoch}
                      locale={locale}
                      question={q.question}
                      answer={drafts[q.id] ?? ""}
                      review={isRevealed ? rubric.map((point, i) => ({
                        point, marked: checks[q.id]?.includes(i) ?? false,
                      })) : undefined}
                    />
                  </div>
                )}

                {sim?.isFinished && (
                  <div className="mb-4">
                    <AnswerReflection epoch={epoch} locale={locale} headingId={`reflection-${q.id}`} />
                  </div>
                )}

                {/* Model Answer Toggle */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Button
                      variant="secondary"
                      size="sm"
                      id={`reveal-${q.id}`}
                      disabled={isBlind && !sim?.isFinished}
                      aria-expanded={isRevealed}
                      aria-controls={isRevealed ? `reference-${q.id}` : undefined}
                      onClick={() => setRevealedIds((prev) => ({ ...prev, [q.id]: !isRevealed }))}
                      className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-xs font-medium bg-stone-100 hover:bg-stone-200/80 text-stone-800"
                    >
                      {isRevealed ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5 mr-1.5" /> {tr("Сховати еталонну відповідь", "Hide reference answer")}
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 mr-1.5" /> {isBlind && !sim?.isFinished
                            ? tr("Спочатку завершіть спробу", "Finish attempt to reveal")
                            : tr("Показати еталон та Red Flags", "Show reference and red flags")}
                        </>
                      )}
                    </Button>
                  </div>

                  {/* Expanded Model Answer & STAR Framework */}
                  {isRevealed && (
                    <div id={`reference-${q.id}`} tabIndex={-1} role="region" aria-label={tr("Еталонна відповідь та самооцінка", "Reference answer and self-rating")} className="min-w-0 break-words p-3 sm:p-5 bg-stone-50 rounded-xl border border-stone-200 text-stone-800 leading-relaxed text-sm space-y-5 motion-safe:animate-fadeIn focus-visible:ring-2 focus-visible:ring-indigo-500">
                      {/* Deep Dive Answer */}
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-900 mb-2">
                          <Target className="w-4 h-4 text-indigo-600" />
                          {tr("Еталонна інженерна відповідь:", "Reference engineering answer:")}
                        </div>
                        <div tabIndex={0} role="region" aria-label={tr("Текст еталонної відповіді", "Reference answer text")} className="prose prose-stone min-w-0 max-w-none overflow-x-auto [overflow-wrap:anywhere] text-sm bg-white p-3 sm:p-4 rounded-lg border border-stone-200/80 focus-visible:ring-2 focus-visible:ring-indigo-500">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{q.model_answer}</ReactMarkdown>
                        </div>
                      </div>

                      {/* Red Flags & Pitfalls */}
                      {q.red_flags && q.red_flags.length > 0 && (
                        <div className="p-4 bg-amber-50/80 rounded-lg border border-amber-200/80">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900 mb-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600" />
                            {tr("Пастки інтерв'юера / Red Flags (чого уникати):", "Interview red flags (what to avoid):")}
                          </div>
                          <ul className="space-y-1.5 text-xs text-amber-950">
                            {q.red_flags.map((flag, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-rose-500 font-bold">✕</span>
                                <span>{flag}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* STAR Framework Story Example */}
                      {q.star_example && (
                        <div className="p-4 bg-indigo-50/70 rounded-lg border border-indigo-200/70">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-900 mb-3">
                            <Award className="w-4 h-4 text-indigo-600" />
                            {tr("Приклад відповіді за методом STAR:", "Example STAR answer:")}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div className="bg-white p-2.5 rounded border border-indigo-100">
                              <span className="font-bold text-indigo-900 block mb-1">{tr("Situation (Ситуація):", "Situation:")}</span>
                              <span className="text-stone-700">{q.star_example.situation}</span>
                            </div>
                            <div className="bg-white p-2.5 rounded border border-indigo-100">
                              <span className="font-bold text-indigo-900 block mb-1">{tr("Task (Задача):", "Task:")}</span>
                              <span className="text-stone-700">{q.star_example.task}</span>
                            </div>
                            <div className="bg-white p-2.5 rounded border border-indigo-100">
                              <span className="font-bold text-indigo-900 block mb-1">{tr("Action (Дія):", "Action:")}</span>
                              <span className="text-stone-700">{q.star_example.action}</span>
                            </div>
                            <div className="bg-white p-2.5 rounded border border-indigo-100">
                              <span className="font-bold text-indigo-900 block mb-1">{tr("Result (Результат):", "Result:")}</span>
                              <span className="text-stone-700">{q.star_example.result}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <FollowUpRound epoch={epoch} locale={locale} ready={!!sim?.isFinished}
                        prompt={(locale === "en" ? EN_FOLLOW_UP : FOLLOW_UP)[q.category] ?? tr(
                          "Який приклад або перевірка переконали б вас, що запропоноване рішення працює?",
                          "What example or check would convince you the proposed solution works?",
                        )} />

                      <fieldset className="min-w-0 space-y-2">
                        <legend className="font-bold text-stone-900">{tr("Що прозвучало у вашій відповіді?", "What did your answer include?")}</legend>
                        <p className="text-xs text-stone-600">{tr("Позначте тільки те, що пояснили самостійно. Для наступної спроби оберіть один пропущений пункт.", "Check only what you explained independently. Choose one missed point for the next round.")}</p>
                        {rubric.map((point, i) => (
                          <label key={i} className="flex min-h-11 min-w-0 gap-2 items-start text-sm">
                            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-indigo-600" checked={checks[q.id]?.includes(i) ?? false}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setChecks((prev) => {
                                  const values = prev[q.id] ?? [];
                                  return { ...prev, [q.id]: checked ? [...values, i] : values.filter((n) => n !== i) };
                                });
                              }} />
                            <span className="min-w-0 break-words">{point}</span>
                          </label>
                        ))}
                      </fieldset>

                      {/* Self-Rating Bar */}
                      <fieldset className="min-w-0 pt-3 border-t border-stone-200">
                        <legend className="text-xs font-bold text-stone-900 mb-2">
                          {tr("Самооцінка цієї спроби. Це запис практики, а не підтвердження навички.", "Self-rating for this attempt. This records practice, not demonstrated skill.")}
                        </legend>
                        {(!sim?.isFinished || ROUND_SECONDS - sim.timeLeft < 5) && <p className="text-xs text-stone-600 mb-2">
                          {tr("Щоб записати самооцінку, завершіть спробу тривалістю щонайменше 5 секунд.", "To save a self-rating, finish an attempt of at least 5 seconds.")}
                        </p>}
                        <div role="status" aria-atomic="true" className="text-xs text-indigo-700">
                          {busy ? tr("Зберігаємо…", "Saving…") : practiced?.done ? `${tr("Самооцінку записано.", "Self-rating saved.")} ${practiced.rating}/3` : saveStatus[q.id] === "failed" ? `${tr("Збереження не підтверджено; сервер міг отримати запит. Повторіть оцінку вручну.", "Save not confirmed; the server may have received the request. Retry the rating manually.")} (${tr("обрана оцінка", "selected rating")}: ${attemptedRating[q.id]}/3)` : offline ? tr("Збереження самооцінки недоступне без зв’язку.", "Self-rating save is unavailable offline.") : ""}
                        </div>
                        <div className="grid grid-cols-1 min-[390px]:grid-cols-2 sm:grid-cols-4 gap-2">
                          {[
                            { rating: 0, label: tr("0 • Не відповів", "0 • No answer"), desc: tr("Розгубився або мовчав", "I got stuck or had no answer"), color: "hover:bg-rose-50 hover:border-rose-300" },
                            { rating: 1, label: tr("1 • Слабко", "1 • Weak"), desc: tr("Плутався в термінах", "Mixed up terms"), color: "hover:bg-amber-50 hover:border-amber-300" },
                            { rating: 2, label: tr("2 • Добре", "2 • Good"), desc: tr("Впевнено розкрив суть", "Explained the core idea"), color: "hover:bg-blue-50 hover:border-blue-300" },
                            { rating: 3, label: tr("3 • Ідеально", "3 • Confident"), desc: tr("Згадав нюанси та Red Flags", "Included nuance and red flags"), color: "hover:bg-emerald-50 hover:border-emerald-300" },
                          ].map((btn) => (
                            <button
                              key={btn.rating}
                              type="button"
                              onClick={() => handleSelfRating(q.id, btn.rating)}
                              disabled={offline || !sim?.isFinished || ROUND_SECONDS - sim.timeLeft < 5 || busy || practiced?.done}
                              className={`min-w-0 min-h-11 break-words focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-70 p-2.5 text-left rounded-lg border text-xs transition-all ${
                                practiced?.rating === btn.rating
                                  ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                  : `bg-white text-stone-800 border-stone-200 ${btn.color}`
                              }`}
                            >
                              <div className="font-semibold">{btn.label}</div>
                              <div
                                className={`text-[11px] mt-0.5 ${
                                  practiced?.rating === btn.rating ? "text-indigo-100" : "text-stone-500"
                                }`}
                              >
                                {btn.desc}
                              </div>
                            </button>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : !blindId && loadedFilter && !loadFailed && !isLoading && !offline && !needsRefresh ? (
        <Card className="p-12 text-center text-stone-500">
          <Brain className="w-8 h-8 text-stone-400 mx-auto mb-2" />
          <p className="font-semibold text-stone-800">{tr("Запитань не знайдено", "No questions found")}</p>
          <p className="text-xs text-stone-500 mt-1">{tr("Спробуйте змінити фільтр або пошуковий запит.", "Try changing filters or search.")}</p>
        </Card>
      ) : null}
    </div>
  );
}
