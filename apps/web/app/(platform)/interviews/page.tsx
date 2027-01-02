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
import { Button } from "@/components/ui/Button";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Play,
  Pause,
  RotateCcw,
  Check,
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

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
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
  // Only the workspace shortcut follows the learner's latest local action.
  // Timing, drafts and acknowledged practice remain in their existing state.
  const [recentRoundId, setRecentRoundId] = React.useState<string | null>(null);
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
    setRecentRoundId(id);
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
    setRecentRoundId(id);
    setSimulators((prev) => {
      const cur = prev[id];
      if (!cur || cur.isFinished) return prev;
      const timeLeft = cur.deadline === null ? cur.timeLeft : secondsRemaining(cur.deadline);
      return { ...prev, [id]: { ...cur, timeLeft, isFinished: !timeLeft, pausedBecauseHidden: false,
        deadline: cur.deadline === null && timeLeft ? Date.now() + timeLeft * 1000 : null } };
    });
  };

  const finishSimulator = (id: string) => {
    setRecentRoundId(id);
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
    setRecentRoundId(id);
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
      setRecentRoundId(id);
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

  // Display the real existing round, not a new aggregate or a mastery metric.
  const recentRound = visibleQuestions.find(q => q.id === recentRoundId && simulators[q.id]?.isActive &&
    (!simulators[q.id].isFinished || !practicedData[q.id]?.done));
  const currentRound = (recentRound && simulators[recentRound.id]?.deadline != null ? recentRound : undefined)
    ?? visibleQuestions.find(q => simulators[q.id]?.deadline != null)
    ?? recentRound
    ?? visibleQuestions.find(q => simulators[q.id]?.isActive && !simulators[q.id].isFinished)
    ?? visibleQuestions.find(q => simulators[q.id]?.isFinished && !practicedData[q.id]?.done);
  const currentRoundState = currentRound ? simulators[currentRound.id] : null;

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-6 text-text-primary sm:space-y-8">
      <header className="min-w-0">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.075em] text-primary-ink">
          {tr("Кар'єрна підготовка до співбесід", "Career interview preparation")}
        </p>
        <h1 className="mt-2 break-words text-[1.75rem] font-semibold leading-tight tracking-[-0.035em] sm:text-[2.15rem]">
          {tr("Симулятор та банк технічних запитань", "Technical interview simulator and question bank")}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-text-secondary sm:text-base">
          {tr("Практикуйте реальні технічні та поведінкові запитання на посаду Junior / Strong Junior Python Backend.", "Practise technical and behavioural questions for Junior / Strong Junior Python Backend roles.")}{" "}
          {tr("Використовуйте 2-хвилинний таймер для формулювання думок, структуруйте відповідь за методом", "Use the 2-minute timer to organize your thoughts and structure answers with")}{" "}
          <strong className="font-semibold text-text-primary">STAR</strong> {tr("та вивчайте підступні «Red Flags» інтерв'юерів.", "and review interview red flags.")}
        </p>
      </header>
      {offline && <p role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">{tr("Браузер повідомляє про відсутність з’єднання. Завантажені запитання, чернетки, таймер та еталони доступні. Збереження самооцінки й нове завантаження потребують зв’язку; після відновлення повторіть вручну. Нічого не надсилається автоматично.", "Your browser reports no connection. Loaded questions, drafts, timers and references remain available. Saving self-ratings and loading new questions require connectivity; retry manually when connected. Nothing is resubmitted automatically.")}</p>}

      {!blindId && currentRound && currentRoundState && <section aria-label={tr("Поточна практика", "Current practice")} className="min-w-0 rounded-lg border border-primary-border bg-primary-soft p-4">
        <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0">
            <p className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-primary-ink">
              {currentRoundState.isFinished ? tr("Спробу завершено · перегляд", "Attempt complete · review")
                : currentRoundState.deadline !== null ? tr("Поточний раунд · час іде", "Current round · running")
                  : tr("Поточний раунд · на паузі", "Current round · paused")}
              {!currentRoundState.isFinished && <span className="ml-2 tabular-nums">{formatTime(currentRoundState.timeLeft)}</span>}
            </p>
            <p className="mt-1 break-words text-base font-semibold text-text-primary">{currentRound.question}</p>
          </div>
          <Button type="button" variant="secondary" className="h-auto min-h-11 max-w-full whitespace-normal" onClick={() => {
            if (isCurrentAuthSession(epoch)) document.getElementById(`${currentRoundState.isFinished ? "reflection" : "answer"}-${currentRound.id}`)?.focus();
          }}>{currentRoundState.isFinished ? tr("Перейти до самоперевірки", "Review this attempt") : tr("Повернутися до поточного раунду", "Return to current round")}<ArrowRight size={16} className="ml-2 shrink-0" aria-hidden="true" /></Button>
        </div>
      </section>}

      {/* Blind practice is the primary starting point, not buried below filters. */}
      <section className="min-w-0 rounded-lg border border-border bg-surface-raised p-4 sm:p-6">
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0">
            <p className="font-mono text-xs uppercase tracking-[0.065em] text-primary-ink">{tr("Практика · 2 хв", "Practice · 2 min")}</p>
            <h2 ref={bankHeadingRef} tabIndex={-1} className="mt-1 text-lg font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-primary-focus focus-visible:ring-offset-2 sm:text-xl">{tr("Співбесіда наосліп", "Blind interview round")}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-secondary">
              {tr("Випадкове запитання з поточної завантаженої добірки. Еталон приховано навіть після закінчення таймера; відкрийте його окремою дією. Чернетка залишається приватною, самооцінка не підтверджує навичку.",
                "Pick one random question from the loaded selection. Its reference stays hidden even when time runs out; reveal it explicitly. Your draft stays private, and self-rating is not demonstrated skill.")}
            </p>
            <p role="status" className="mt-2 text-[13px] leading-relaxed text-text-muted">
              {loadedSelection ? <>{tr("Ще не відпрацьовано чи відкрито за цей візит (без збережених чернеток):", "Not yet practised or revealed this visit (excluding saved drafts):")} <span className="font-semibold tabular-nums text-text-primary">{unseenIds.length}</span></>
                : tr("Дочекайтеся завантаження вибраних фільтрів.", "Wait for the selected filters to load.")}
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2 lg:max-w-[320px] lg:justify-end">
            {blindId ? <>
              <Button variant="secondary" onClick={leaveBlindRound} className="h-auto min-h-11 max-w-full whitespace-normal text-left">
                {tr("До банку (зберегти чернетку й призупинити таймер)", "Back to bank (keep draft and pause timer)")}
              </Button>
              <Button variant="primary" onClick={drawBlindQuestion} disabled={!canDraw} className="h-auto min-h-11 max-w-full whitespace-normal">
                {tr("Наступне невідкрите запитання", "Next unseen question")}
              </Button>
            </> : <Button type="button" onClick={drawBlindQuestion} disabled={!canDraw} className="min-h-11 max-w-full px-4">
              {tr("Почати раунд наосліп", "Start blind round")}<ArrowRight size={16} className="ml-2 shrink-0" aria-hidden="true" />
            </Button>}
          </div>
        </div>
        {runningTimer && !blindId && <p className="mt-3 border-t border-border pt-2 text-[13px] text-text-secondary">{tr("Призупиніть або завершіть активний таймер перед новим раундом.", "Pause or finish the active timer before starting a blind round.")}</p>}
        {blindId && blindSimulator && !blindSimulator.isFinished && <p className="mt-3 border-t border-border pt-2 text-[13px] text-text-secondary">{tr("Завершіть поточну спробу, щоб перейти до наступного запитання.", "Finish the current attempt before moving to the next question.")}</p>}
        {blindId && visibleQuestions.length === 0 && <p role="alert" className="mt-3 border-t border-border pt-2 text-sm text-amber-900">{tr("Це запитання більше не завантажене. Поверніться до банку; ваша чернетка не видаляється.", "This question is no longer loaded. Return to the bank; your draft is not deleted.")}</p>}
      </section>

      {!blindId && <section aria-label={tr("Фільтри банку запитань", "Question bank filters")} className="min-w-0 border-b border-border pb-4">
        <div className="grid min-w-0 grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.85fr)_minmax(0,1.35fr)]">
          <label className="block min-w-0 space-y-1.5 text-sm font-medium">
            <span>{tr("Тема", "Topic")}</span>
            <select value={selectedCategory} disabled={offline} onChange={e => { if (!isInterviewOffline()) setSelectedCategory(e.target.value); }}
              className="block min-h-11 w-full min-w-0 max-w-full rounded-md border border-control-border bg-surface-raised px-2.5 py-2 text-sm font-normal focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-60">
              {CATEGORIES.map(cat => <option key={cat.id} value={cat.id}>{locale === "en" ? EN_CATEGORY[cat.id] ?? cat.label : cat.label}</option>)}
            </select>
          </label>
          <label className="block min-w-0 space-y-1.5 text-sm font-medium">
            <span>{tr("Грейд", "Level")}</span>
            <select value={selectedGrade} disabled={offline} onChange={e => { if (!isInterviewOffline()) setSelectedGrade(e.target.value); }}
              className="block min-h-11 w-full min-w-0 max-w-full rounded-md border border-control-border bg-surface-raised px-2.5 py-2 text-sm font-normal focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-60">
              {GRADES.map(g => <option key={g.id} value={g.id}>{g.id === "all" ? tr(g.label, "All levels") : g.label}</option>)}
            </select>
          </label>
          <label className="col-span-2 block min-w-0 space-y-1.5 text-sm font-medium md:col-span-1">
            <span>{tr("Пошук запитання чи теми", "Search questions or topics")}</span>
            <input type="search" value={search} onChange={e => setSearch(e.target.value)}
              placeholder={tr("Пошук запитання чи теми...", "Search questions or topics...")}
              className="block min-h-11 w-full min-w-0 max-w-full rounded-md border border-control-border bg-surface-raised px-3 py-2 text-base font-normal focus-visible:ring-2 focus-visible:ring-primary-focus sm:text-sm" />
          </label>
        </div>
      </section>}

      {!blindId && hiddenRounds.length > 0 && <section aria-label={tr("Призупинені раунди поза результатами", "Paused rounds outside results")} className="min-w-0 space-y-2 rounded-md border-l-2 border-amber-500 bg-amber-50 p-3">
        <p role="status" className="text-sm font-semibold text-amber-950">
          {tr("Незавершені раунди поза результатами:", "Unfinished rounds outside results:")} {hiddenRounds.length}.
        </p>
        <p className="text-[13px] leading-relaxed text-amber-950">{tr("Коли запитання приховано фільтром, його таймер призупиняється. Поверни запитання й натисни «Продовжити», щоб відновити відлік. Час і чернетка залишаються на цьому візиті.", "When a question is hidden by a filter, its timer is paused. Bring the question back and select Resume to continue counting down. Its remaining time and draft stay available this visit.")}</p>
        <div className="flex flex-wrap gap-2">
          {search && loadedHiddenRounds.length > 0 && <Button type="button" variant="secondary" className="min-h-11 h-auto max-w-full whitespace-normal py-2" onClick={() => { if (isCurrentAuthSession(epoch)) setSearch(""); }}>
            {tr("Показати призупинені раунди в завантажених запитаннях", "Show paused rounds in loaded questions")}
          </Button>}
          {(selectedCategory !== "all" || selectedGrade !== "all") && !offline && <Button type="button" variant="secondary" disabled={isLoading} className="min-h-11 h-auto max-w-full whitespace-normal py-2" onClick={findAllQuestions}>
            {tr("Знайти призупинені раунди в усіх темах", "Find paused rounds across all topics")}
          </Button>}
        </div>
        {loadedHiddenRounds.length < hiddenRounds.length && <p className="text-[13px] leading-relaxed text-amber-950">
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

      <section aria-label={blindId ? tr("Поточне запитання", "Current question") : tr("Банк запитань", "Question bank")} className="min-w-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">{blindId ? tr("Поточне запитання", "Current question") : tr("Банк запитань", "Question bank")}</h2>
        {!blindId && loadedSelection && !isLoading && <p className="text-[13px] tabular-nums text-text-muted">{visibleQuestions.length} {tr("показано", "shown")}</p>}
      </div>
      {(loadFailed || needsRefresh || isLoading || offline) && <div className="mb-3 space-y-2 rounded-md border border-border bg-surface-raised p-3">
        <p role="status" className="text-sm text-stone-600">
          {isLoading ? tr("Завантажуємо запитання…", "Loading questions…") : loadFailed ? tr("Не вдалося завантажити запитання. Чернетки залишаються у вкладці.", "Could not load questions. Drafts remain in this tab.") : tr("Свіжість запитань не підтверджено.", "Question freshness is not confirmed.")}
        </p>
        {loadedFilter && <p className="text-xs text-amber-900">{tr("Показано раніше завантажені запитання.", "Showing previously loaded questions.")}{(loadedFilter.category !== selectedCategory || loadedFilter.grade !== selectedGrade) && (" " + tr("Новий фільтр ще не підтверджено.", "The new filter is not confirmed yet."))}</p>}
        <Button variant="secondary" disabled={offline || isLoading} onClick={() => { if (!isInterviewOffline()) setReload(n => n + 1); }}>{tr("Оновити запитання", "Refresh questions")}</Button>
      </div>}
      {visibleQuestions.length > 0 ? (
        <div className="min-w-0 border-t border-border">
          {visibleQuestions.map((q, position) => {
            const sim = simulators[q.id];
            const isBlind = blindId === q.id;
            const isRevealed = revealedIds[q.id] === true;
            const rubric = q.key_points?.length ? q.key_points : locale === "en" ? ["I stated the main idea.", "I explained it using a specific example.", "I identified a limitation or verification method."] : DEFAULT_CHECKS;
            const busy = saveStatus[q.id] === "saving";
            const practiced = practicedData[q.id];

            const referenceToggle = <Button variant="secondary" size="sm" id={`reveal-${q.id}`}
              disabled={isBlind && !sim?.isFinished} aria-expanded={isRevealed}
              aria-controls={isRevealed ? `reference-${q.id}` : undefined}
              onClick={() => setRevealedIds(prev => ({ ...prev, [q.id]: !isRevealed }))}
              className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-[13px]">
              {isRevealed ? <><EyeOff className="mr-1.5 size-4 shrink-0" aria-hidden="true" />{tr("Сховати еталонну відповідь", "Hide reference answer")}</>
                : <><Eye className="mr-1.5 size-4 shrink-0" aria-hidden="true" />{isBlind && !sim?.isFinished
                  ? tr("Спочатку завершіть спробу", "Finish attempt to reveal") : tr("Показати еталон та Red Flags", "Show reference and red flags")}</>}
            </Button>;

            return (
              <article key={q.id} className={`min-w-0 border-b border-border py-4 sm:py-5 ${sim?.isActive ? "border-l-2 border-l-primary bg-surface-raised pl-3 pr-3 sm:pl-5 sm:pr-5" : ""}`}>
                <div className="mb-2 flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[13px] text-text-secondary [overflow-wrap:anywhere]">
                  <span className="font-mono tabular-nums text-primary-ink" aria-hidden="true">{String(position + 1).padStart(2, "0")}</span>
                  <span className="font-medium">{(locale === "en" ? EN_CATEGORY[q.category] : CATEGORIES.find(c => c.id === q.category)?.label) || q.category}</span>
                  <span aria-hidden="true">·</span><span className="font-medium">{q.grade || "Junior"}</span>
                  <span aria-hidden="true">·</span><span>{q.company_type || "Fintech / Product SaaS"}</span>
                  <span aria-hidden="true">·</span><span>{q.interview_text_locale === "en" ? "English" : "Українська"}</span>
                  {practiced?.done && <span className="font-semibold text-primary-ink">
                    {tr("Самооцінка:", "Self-rating:")} <span className="tabular-nums">{practiced.rating}/3</span>
                  </span>}
                </div>
                <h3 className="mb-3 max-w-3xl [overflow-wrap:anywhere] text-[1.13rem] font-semibold leading-snug tracking-[-0.015em] sm:text-[1.25rem]">{q.question}</h3>
                {(!sim?.isActive || (!offline && !isBlind)) && <div className={`min-w-0 items-center gap-2 ${sim?.isActive || isRevealed ? "mb-4" : ""} ${sim?.isActive ? "flex flex-wrap" : "grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] sm:flex sm:flex-wrap"}`}>
                  {!sim?.isActive && <Button size="sm" type="button" onClick={() => drafts[q.id] ? openDraft(q.id) : startSimulator(q.id)}
                    className="h-auto min-h-11 max-w-full whitespace-normal text-[13px]">
                    <Play className="mr-1.5 size-4 shrink-0" aria-hidden="true" />{drafts[q.id] ? tr("Відкрити чернетку", "Open draft") : tr("Симулятор (2 хв)", "Simulator (2 min)")}
                  </Button>}
                  {!sim?.isActive && referenceToggle}
                  {!offline && !isBlind && <Link href={`/mentor?prompt=${encodeURIComponent(
                    tr(`Проведи зі мною мок-інтерв'ю на тему: "${q.question}". Запитай мене, оціни мою відповідь та розкажи про пастки.`, `Conduct a mock interview on: "${q.question}". Ask a question, give feedback on my answer and discuss pitfalls.`)
                  )}`} className="col-span-2 inline-flex min-h-11 max-w-full items-center gap-1.5 text-[13px] font-medium text-primary-ink underline decoration-primary-border underline-offset-4 hover:decoration-primary focus-visible:ring-2 focus-visible:ring-primary-focus">
                    {tr("Мок-інтерв'ю з ІІ", "Mock interview with AI")}<ArrowRight size={15} className="shrink-0" aria-hidden="true" />
                  </Link>}
                </div>}

                {/* Interactive Simulator Section */}
                {sim?.isActive && (
                  <div className="mb-5 min-w-0 space-y-4 border-t border-border pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          role="timer" aria-live="off" aria-label={tr("Залишок часу", "Time remaining")} className={`shrink-0 font-mono text-[1.9rem] font-semibold leading-none tabular-nums ${
                            sim.timeLeft <= 30 ? "text-rose-700" : "text-primary-ink"
                          }`}
                        >
                          {formatTime(sim.timeLeft)}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-text-primary">
                            {tr("Таймер відповіді на співбесіді", "Interview answer timer")}
                          </div>
                          <div role="status" aria-atomic="true" className="text-[13px] leading-relaxed text-text-muted">
                            {sim.deadline !== null
                              ? tr("Час іде — формулюйте структуру відповіді в голос або чернетку", "Timer running — organize your answer aloud or in the draft")
                              : sim.isFinished ? tr("Спробу завершено", "Attempt complete") : tr("Таймер на паузі", "Timer paused")}
                          </div>
                        </div>
                      </div>

                      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => toggleTimer(q.id)}
                          disabled={sim.isFinished}
                          className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2 text-[13px]"
                        >
                          {sim.deadline !== null ? (
                            <>
                              <Pause className="w-3.5 h-3.5 mr-1 text-stone-500" aria-hidden="true" /> {tr("Пауза", "Pause")}
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 mr-1 text-primary-ink" aria-hidden="true" /> {tr("Продовжити", "Resume")}
                            </>
                          )}
                        </Button>

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => finishSimulator(q.id)}
                          disabled={sim.isFinished}
                          className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2 text-[13px]"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> {tr("Завершити спробу", "Finish attempt")}
                        </Button>

                        {!isBlind && <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startSimulator(q.id)}
                          disabled={busy}
                          className="h-auto min-h-11 max-w-full whitespace-normal px-3 py-2 text-[13px] text-text-secondary"
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> {tr("Нова спроба", "New attempt")}
                        </Button>}

                      </div>
                    </div>

                    {/* Progress bar of timer */}
                    <div aria-hidden="true" className="h-1 w-full overflow-hidden rounded-sm bg-border">
                      <div
                        className={`h-full motion-safe:transition-[width] duration-1000 ${
                          sim.timeLeft <= 30 ? "bg-rose-700" : "bg-primary"
                        }`}
                        style={{ width: `${(sim.timeLeft / ROUND_SECONDS) * 100}%` }}
                      />
                    </div>

                    {/* Private Draft Area */}
                    <div>
                      <label htmlFor={`answer-${q.id}`} className="mb-2 block text-sm font-medium text-text-primary">
                        {tr("Ваша приватна чернетка / план відповіді (як на білій дошці):", "Your private draft / answer outline:")}
                      </label>
                      <textarea
                        id={`answer-${q.id}`}
                        value={drafts[q.id] ?? ""}
                        maxLength={MAX_DRAFT}
                        onChange={(e) => updateDraft(q.id, e.target.value)}
                        rows={4}
                        placeholder={tr("Наприклад: 1. Визначення та призначення; 2. Кейс з практики; 3. Чому важливо уникати...", "Example: 1. Definition and purpose; 2. A practical case; 3. Why it matters...")}
                        className="min-h-28 w-full min-w-0 max-w-full resize-y rounded-md border border-control-border bg-surface-raised p-3 text-base leading-relaxed text-text-primary focus-visible:ring-2 focus-visible:ring-primary-focus sm:text-sm"
                      />
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[13px] leading-relaxed text-text-muted">
                        <span>{draftStorageOk && draftKey ? tr("Чернетка переживе оновлення цієї вкладки. На сервер текст не надсилається.", "Draft survives a refresh of this tab. Text is not sent to the server.") : tr("Текст доступний лише на цій сторінці. Скопіюйте його перед оновленням.", "Text is available only on this page. Copy it before refreshing.")}</span>
                        {drafts[q.id] && <button type="button" className="min-h-11 font-medium underline focus-visible:ring-2 focus-visible:ring-primary-focus" onClick={() => { updateDraft(q.id, ""); document.getElementById(`answer-${q.id}`)?.focus(); }}>{tr("Очистити чернетку", "Clear draft")}</button>}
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

                {sim?.isActive && <div className="mb-4">{referenceToggle}</div>}

                <div className="space-y-4">
                  {/* Expanded Model Answer & STAR Framework */}
                  {isRevealed && (
                    <div id={`reference-${q.id}`} tabIndex={-1} role="region" aria-label={tr("Еталонна відповідь та самооцінка", "Reference answer and self-rating")} className="min-w-0 space-y-5 border-t border-border pt-5 text-sm leading-relaxed text-text-primary focus-visible:ring-2 focus-visible:ring-primary-focus">
                      {/* Deep Dive Answer */}
                      <div>
                        <h4 className="mb-2 text-base font-semibold tracking-tight">{tr("Еталонна інженерна відповідь:", "Reference engineering answer:")}</h4>
                        <div tabIndex={0} role="region" aria-label={tr("Текст еталонної відповіді", "Reference answer text")} className="min-w-0 max-w-none overflow-x-auto [overflow-wrap:anywhere] rounded-md border border-border bg-surface-raised p-3 text-sm leading-[1.7] focus-visible:ring-2 focus-visible:ring-primary-focus sm:p-4 [&_p+p]:mt-3 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-text-primary [&_pre]:p-3 [&_pre]:text-surface-raised [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{q.model_answer}</ReactMarkdown>
                        </div>
                      </div>

                      {/* Red Flags & Pitfalls */}
                      {q.red_flags && q.red_flags.length > 0 && (
                        <div className="rounded-md border-l-2 border-amber-500 bg-amber-50 p-3 sm:p-4">
                          <h4 className="mb-2 text-base font-semibold text-amber-950">{tr("Пастки інтерв'юера / Red Flags (чого уникати):", "Interview red flags (what to avoid):")}</h4>
                          <ul className="space-y-2 text-sm leading-relaxed text-amber-950">
                            {q.red_flags.map((flag, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="font-medium text-amber-900" aria-hidden="true">—</span>
                                <span>{flag}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* STAR Framework Story Example */}
                      {q.star_example && (
                        <div className="min-w-0 border-t border-border pt-4">
                          <h4 className="mb-3 text-base font-semibold tracking-tight">{tr("Приклад відповіді за методом STAR:", "Example STAR answer:")}</h4>
                          <div className="grid min-w-0 gap-x-6 sm:grid-cols-2 text-sm">
                            <div className="min-w-0 border-t border-border py-3">
                              <span className="mb-1 block font-semibold text-primary-ink">{tr("Situation (Ситуація):", "Situation:")}</span>
                              <span className="text-text-secondary">{q.star_example.situation}</span>
                            </div>
                            <div className="min-w-0 border-t border-border py-3">
                              <span className="mb-1 block font-semibold text-primary-ink">{tr("Task (Задача):", "Task:")}</span>
                              <span className="text-text-secondary">{q.star_example.task}</span>
                            </div>
                            <div className="min-w-0 border-t border-border py-3">
                              <span className="mb-1 block font-semibold text-primary-ink">{tr("Action (Дія):", "Action:")}</span>
                              <span className="text-text-secondary">{q.star_example.action}</span>
                            </div>
                            <div className="min-w-0 border-t border-border py-3">
                              <span className="mb-1 block font-semibold text-primary-ink">{tr("Result (Результат):", "Result:")}</span>
                              <span className="text-text-secondary">{q.star_example.result}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <FollowUpRound epoch={epoch} locale={locale} ready={!!sim?.isFinished}
                        prompt={(locale === "en" ? EN_FOLLOW_UP : FOLLOW_UP)[q.category] ?? tr(
                          "Який приклад або перевірка переконали б вас, що запропоноване рішення працює?",
                          "What example or check would convince you the proposed solution works?",
                        )} />

                      <fieldset className="min-w-0 space-y-2 border-t border-border pt-3">
                        <legend className="pr-2 text-base font-semibold">{tr("Що прозвучало у вашій відповіді?", "What did your answer include?")}</legend>
                        <p className="text-[13px] leading-relaxed text-text-secondary">{tr("Позначте тільки те, що пояснили самостійно. Для наступної спроби оберіть один пропущений пункт.", "Check only what you explained independently. Choose one missed point for the next round.")}</p>
                        {rubric.map((point, i) => (
                          <label key={i} className="flex min-h-11 min-w-0 items-start gap-2 border-b border-border py-2 text-sm">
                            <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={checks[q.id]?.includes(i) ?? false}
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
                      <fieldset className="min-w-0 space-y-2 border-t border-border pt-3">
                        <legend className="mb-2 pr-2 text-sm font-semibold text-text-primary">
                          {tr("Самооцінка цієї спроби. Це запис практики, а не підтвердження навички.", "Self-rating for this attempt. This records practice, not demonstrated skill.")}
                        </legend>
                        {(!sim?.isFinished || ROUND_SECONDS - sim.timeLeft < 5) && <p className="mb-2 text-[13px] leading-relaxed text-text-secondary">
                          {tr("Щоб записати самооцінку, завершіть спробу тривалістю щонайменше 5 секунд.", "To save a self-rating, finish an attempt of at least 5 seconds.")}
                        </p>}
                        <div role="status" aria-atomic="true" className="text-[13px] leading-relaxed text-primary-ink">
                          {busy ? tr("Зберігаємо…", "Saving…") : practiced?.done ? `${tr("Самооцінку записано.", "Self-rating saved.")} ${practiced.rating}/3` : saveStatus[q.id] === "failed" ? `${tr("Збереження не підтверджено; сервер міг отримати запит. Повторіть оцінку вручну.", "Save not confirmed; the server may have received the request. Retry the rating manually.")} (${tr("обрана оцінка", "selected rating")}: ${attemptedRating[q.id]}/3)` : offline ? tr("Збереження самооцінки недоступне без зв’язку.", "Self-rating save is unavailable offline.") : ""}
                        </div>
                        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          {[
                            { rating: 0, label: tr("0 • Не відповів", "0 • No answer"), desc: tr("Розгубився або мовчав", "I got stuck or had no answer") },
                            { rating: 1, label: tr("1 • Слабко", "1 • Weak"), desc: tr("Плутався в термінах", "Mixed up terms") },
                            { rating: 2, label: tr("2 • Добре", "2 • Good"), desc: tr("Впевнено розкрив суть", "Explained the core idea") },
                            { rating: 3, label: tr("3 • Ідеально", "3 • Confident"), desc: tr("Згадав нюанси та Red Flags", "Included nuance and red flags") },
                          ].map((btn) => (
                            <button
                              key={btn.rating}
                              type="button"
                              onClick={() => handleSelfRating(q.id, btn.rating)}
                              disabled={offline || !sim?.isFinished || ROUND_SECONDS - sim.timeLeft < 5 || busy || practiced?.done}
                              className={`min-h-11 min-w-0 break-words rounded-md border p-3 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-primary-focus focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-70 ${
                                practiced?.rating === btn.rating
                                  ? "border-primary bg-primary-soft text-primary-ink"
                                  : "border-control-border bg-surface-raised text-text-primary hover:bg-surface-alt"
                              }`}
                            >
                              <div className="font-semibold">{btn.label}</div>
                              <div
                                className="mt-1 text-[13px] leading-relaxed text-text-secondary"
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
              </article>
            );
          })}
        </div>
      ) : !blindId && loadedFilter && !loadFailed && !isLoading && !offline && !needsRefresh ? (
        <div className="border-t border-border py-8 text-text-secondary">
          <p className="font-semibold text-text-primary">{tr("Запитань не знайдено", "No questions found")}</p>
          <p className="mt-1 text-sm">{tr("Спробуйте змінити фільтр або пошуковий запит.", "Try changing filters or search.")}</p>
        </div>
      ) : null}
      </section>
    </div>
  );
}
