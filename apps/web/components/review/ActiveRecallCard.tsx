"use client";

import { useTranslation } from "@/lib/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { ReviewCard } from "@/lib/types";
import {
  Brain,
  CheckCircle2,
  Code,
  HelpCircle,
  Sparkles,
  UserCheck,
  XCircle,
  Eye,
  RotateCcw,
  Zap,
  Bug,
  FileCode2,
  ChevronRight,
  Check,
} from "lucide-react";

interface ActiveRecallCardProps {
  card: ReviewCard;
  onGrade: (rating: number, durationSeconds: number) => void;
  isSubmitting?: boolean;
}

export function ActiveRecallCard({ card, onGrade, isSubmitting }: ActiveRecallCardProps) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [isRevealed, setIsRevealed] = useState(false);
  const [userNotes, setUserNotes] = useState("");
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
  // Time spent is measured per card, not per component mount.
  const startTimeRef = useRef<number>(0);

  // Reset local state when card changes
  useEffect(() => {
    startTimeRef.current = Date.now();
    setIsRevealed(false);
    setUserNotes("");
    setSelectedOptionIndex(null);
  }, [card.id]);

  const handleSelectGrade = useCallback(
    (rating: number) => {
      const duration = Math.round((Date.now() - startTimeRef.current) / 1000);
      onGrade(rating, duration);
    },
    [onGrade],
  );

  // Keyboard shortcut listener: Space to reveal, 1-4 to grade
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is actively typing in textarea
      if (
        document.activeElement?.tagName === "TEXTAREA" ||
        document.activeElement?.tagName === "INPUT"
      ) {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          setIsRevealed(true);
        }
        return;
      }

      if (e.code === "Space" && !isRevealed) {
        e.preventDefault();
        setIsRevealed(true);
      } else if (isRevealed && !isSubmitting) {
        if (e.key === "1") {
          e.preventDefault();
          handleSelectGrade(1);
        } else if (e.key === "2") {
          e.preventDefault();
          handleSelectGrade(2);
        } else if (e.key === "3") {
          e.preventDefault();
          handleSelectGrade(3);
        } else if (e.key === "4") {
          e.preventDefault();
          handleSelectGrade(4);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isRevealed, isSubmitting, handleSelectGrade]);

  const getKindBadge = () => {
    if (card.challenge_type === "bug_hunt") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/80">
          <Bug className="w-3.5 h-3.5 text-rose-600" />
          {tr("Дебагінг: Знайти баг", "Debugging: find the bug")}
        </span>
      );
    }
    if (card.challenge_type === "refactor") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-50 text-cyan-700 border border-cyan-200/80">
          <Code className="w-3.5 h-3.5 text-cyan-600" />
          {tr("Рефакторинг: Clean Code", "Refactoring: clean code")}
        </span>
      );
    }

    switch (card.card_kind) {
      case "theory":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
            <Brain className="w-3.5 h-3.5 text-emerald-600" />
            {tr("Теорія & Ментальні моделі", "Theory & mental models")}
          </span>
        );
      case "quiz":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
            <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
            {tr("Квіз / Діагностика", "Quiz / diagnostic")}
          </span>
        );
      case "micro_task":
      case "practice":
      case "task":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200/80">
            <Zap className="w-3.5 h-3.5 text-violet-600" />
            {tr("Практичний код-виклик", "Coding challenge")}
          </span>
        );
      case "interview":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80">
            <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
            {tr("Питання зі співбесіди", "Interview question")}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-200">
            <Brain className="w-3.5 h-3.5" />
            {tr("Повторення", "Review")}
          </span>
        );
    }
  };

  return (
    <div className="bg-white border border-stone-200/90 rounded-3xl p-6 sm:p-8 shadow-xs relative overflow-hidden transition-all duration-300">
      {/* Top Meta Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-stone-200/80 text-xs text-stone-500">
        <div className="flex items-center gap-2.5">
          {getKindBadge()}
          {card.node_id && (
            <span className="px-2.5 py-0.5 rounded-md bg-stone-100 text-stone-600 font-mono text-[11px] border border-stone-200/60">
              {card.node_id}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-[11px]">
          <span title={tr("Поточний інтервал повторення", "Current review interval")}>
            {tr("Інтервал:", "Interval:")} <strong className="text-stone-800">{card.interval_days} {tr("дн.", "days")}</strong>
          </span>
          <span title={tr("Когнітивний коефіцієнт легкості", "Ease factor")}>
            EF: <strong className="text-stone-800">{card.ease_factor.toFixed(2)}</strong>
          </span>
          {card.lapses !== undefined && card.lapses > 0 && (
            <span className="text-rose-600 font-medium" title={tr("Кількість забувань", "Lapse count")}>
              {tr("Забувань:", "Lapses:")} <strong>{card.lapses}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Stage 1: The Prompt / Active Recall Question */}
      <div className="space-y-5">
        <h2 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight leading-snug whitespace-pre-line">
          {card.prompt}
        </h2>

        {/* If Practice Challenge with Code Starter */}
        {card.code_starter && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-stone-500">
              <span className="flex items-center gap-1.5">
                <FileCode2 className="w-3.5 h-3.5 text-indigo-600" />
                {tr("Вихідний фрагмент коду для аналізу:", "Code excerpt for analysis:")}
              </span>
            </div>
            <pre className="p-4 rounded-2xl bg-stone-900 text-stone-100 font-mono text-xs sm:text-sm overflow-x-auto shadow-inner leading-relaxed border border-stone-800">
              <code>{card.code_starter}</code>
            </pre>
          </div>
        )}

        {/* If Quiz: Show Options for Interactive Choice */}
        {card.options && card.options.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              {tr("Виберіть правильну відповідь:", "Choose the correct answer:")}
            </p>
            <div className="grid grid-cols-1 gap-2">
              {card.options.map((opt, idx) => {
                const isSelected = selectedOptionIndex === idx;
                const isCorrect = isRevealed && opt === card.model_answer;
                const isWrongSelected = isRevealed && isSelected && !isCorrect;

                let btnStyle =
                  "border-stone-200 bg-stone-50/70 text-stone-800 hover:border-stone-300 hover:bg-stone-100/80";
                if (isSelected && !isRevealed) {
                  btnStyle = "border-indigo-500 bg-indigo-50 text-indigo-900 font-medium ring-1 ring-indigo-500/20";
                } else if (isCorrect) {
                  btnStyle = "border-emerald-500 bg-emerald-50 text-emerald-900 font-medium ring-1 ring-emerald-500/30";
                } else if (isWrongSelected) {
                  btnStyle = "border-rose-400 bg-rose-50 text-rose-900 ring-1 ring-rose-400/20";
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isRevealed}
                    onClick={() => {
                      setSelectedOptionIndex(idx);
                      if (!isRevealed) setIsRevealed(true);
                    }}
                    className={`flex items-center gap-3 w-full p-3.5 rounded-2xl border text-left text-sm transition-all cursor-pointer ${btnStyle}`}
                  >
                    <span className="w-6 h-6 rounded-lg bg-stone-200/80 flex items-center justify-center font-mono text-xs text-stone-700 shrink-0 font-bold">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="flex-1 font-mono text-xs sm:text-sm">{opt}</span>
                    {isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                    {isWrongSelected && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* If Not Quiz: Scratchpad for Active Recall */}
        {(!card.options || card.options.length === 0) && !isRevealed && (
          <div className="pt-1 space-y-2">
            <label className="text-xs font-medium text-stone-500 flex items-center justify-between">
              <span>{tr("Спробуйте відтворити відповідь або ключові пункти:", "Try recalling the answer or key points:")}</span>
              <span className="text-[11px] text-stone-400">{tr("Ctrl+Enter для перевірки", "Ctrl+Enter to reveal")}</span>
            </label>
            <textarea
              value={userNotes}
              onChange={(e) => setUserNotes(e.target.value)}
              placeholder={tr("Введіть ключові терміни, тезову відповідь або фрагмент коду для самоперевірки...", "Enter key terms, an outline or code for self-check...")}
              rows={3}
              className="w-full rounded-2xl bg-stone-50/80 border border-stone-200 p-4 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all font-mono"
            />
          </div>
        )}
      </div>

      {/* Reveal Button (if not revealed yet) */}
      {!isRevealed && (
        <div className="mt-6 pt-5 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-xs text-stone-400 order-2 sm:order-1">
            {tr("Натисніть", "Press")} <kbd className="px-2 py-0.5 rounded bg-stone-100 border border-stone-200 text-stone-600 font-mono text-[11px]">{tr("Пробіл", "Space")}</kbd> {tr("для розкриття відповіді", "to reveal the answer")}
          </span>

          <button
            type="button"
            onClick={() => setIsRevealed(true)}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-xs order-1 sm:order-2 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>{tr("Перевірити себе", "Check yourself")}</span>
          </button>
        </div>
      )}

      {/* Stage 2 & 3: Revealed Answer & Self-Scoring */}
      {isRevealed && (
        <div className="mt-6 pt-6 border-t border-stone-200/80 space-y-6 animate-in fade-in duration-200">
          {/* Reference Answer Box */}
          <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 text-emerald-950 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>{tr("Еталонне пояснення / Розв'язок:", "Reference explanation / solution:")}</span>
            </div>
            <div className="text-sm leading-relaxed whitespace-pre-wrap font-sans text-stone-800">
              {card.model_answer}
            </div>
          </div>

          {/* In-depth Conceptual Explanation */}
          {card.explanation && (
            <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200/80 text-stone-800 space-y-2 text-xs leading-relaxed">
              <span className="font-bold uppercase tracking-wider text-stone-500 text-[10px] block">
                {tr("Глибинний аналіз та механізм:", "Detailed analysis and mechanism:")}
              </span>
              <p className="whitespace-pre-wrap text-stone-700">{card.explanation}</p>
            </div>
          )}

          {/* Key points checklist */}
          {card.key_points && card.key_points.length > 0 && (
            <div className="space-y-2 pt-1">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                {tr("Ключові тези для повторення:", "Key points to review:")}
              </span>
              <div className="space-y-1.5">
                {card.key_points.map((pt, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-stone-700">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* User's typed notes comparison */}
          {userNotes.trim() && (
            <div className="p-3.5 rounded-xl bg-stone-100/70 border border-stone-200 text-xs space-y-1">
              <span className="text-stone-500 text-[11px] font-medium block">{tr("Ваша відповідь:", "Your answer:")}</span>
              <p className="text-stone-800 font-mono whitespace-pre-wrap">{userNotes}</p>
            </div>
          )}

          {/* Stage 3: Evidence-Based 4-Grade SRS Buttons */}
          <div className="pt-4 border-t border-stone-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-stone-600 uppercase tracking-wider">
                {tr("Самооцінка пригадування:", "Self-rate your recall:")}
              </p>
              <span className="text-[11px] text-stone-400">{tr("Клавіші 1, 2, 3, 4", "Keys 1, 2, 3, 4")}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {/* Rating 1: Again */}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSelectGrade(1)}
                className="p-3 rounded-2xl border border-rose-200 bg-rose-50/80 hover:bg-rose-100/80 hover:border-rose-300 text-left transition-all group disabled:opacity-50 cursor-pointer shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs font-bold text-rose-700">
                  <span>{tr("1. Не згадав", "1. Again")}</span>
                  <span className="text-[10px] bg-rose-200/60 px-1.5 py-0.5 rounded font-mono">
                    {tr("Сьогодні", "Today")}
                  </span>
                </div>
                <p className="text-[11px] text-rose-600/80 mt-1">{tr("Повторити в цій сесії", "Review in this session")}</p>
              </button>

              {/* Rating 2: Hard */}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSelectGrade(2)}
                className="p-3 rounded-2xl border border-amber-200 bg-amber-50/80 hover:bg-amber-100/80 hover:border-amber-300 text-left transition-all group disabled:opacity-50 cursor-pointer shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs font-bold text-amber-700">
                  <span>{tr("2. Важко", "2. Hard")}</span>
                  <span className="text-[10px] bg-amber-200/60 px-1.5 py-0.5 rounded font-mono">
                    {tr("~1-2 дн.", "~1–2 days")}
                  </span>
                </div>
                <p className="text-[11px] text-amber-600/80 mt-1">{tr("Згадав з зусиллям", "Recalled with effort")}</p>
              </button>

              {/* Rating 3: Good */}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSelectGrade(3)}
                className="p-3 rounded-2xl border border-sky-200 bg-sky-50/80 hover:bg-sky-100/80 hover:border-sky-300 text-left transition-all group disabled:opacity-50 cursor-pointer shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs font-bold text-sky-700">
                  <span>{tr("3. Добре", "3. Good")}</span>
                  <span className="text-[10px] bg-sky-200/60 px-1.5 py-0.5 rounded font-mono">
                    {tr("+інтервал", "+interval")}
                  </span>
                </div>
                <p className="text-[11px] text-sky-600/80 mt-1">{tr("Згадав правильно", "Recalled correctly")}</p>
              </button>

              {/* Rating 4: Easy */}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSelectGrade(4)}
                className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/80 hover:border-emerald-300 text-left transition-all group disabled:opacity-50 cursor-pointer shadow-2xs"
              >
                <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
                  <span>{tr("4. Легко", "4. Easy")}</span>
                  <span className="text-[10px] bg-emerald-200/60 px-1.5 py-0.5 rounded font-mono">
                    {tr("макс. крок", "max interval")}
                  </span>
                </div>
                <p className="text-[11px] text-emerald-600/80 mt-1">{tr("Миттєве відтворення", "Immediate recall")}</p>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
