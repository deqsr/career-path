"use client";

import Link from "next/link";
import { Award, RotateCw, ArrowRight } from "lucide-react";
import type { RetentionSummary } from "@/lib/types";

interface SessionSummaryProps {
  cardsReviewed?: number;
  xpEarned?: number;
  accuracyPercent?: number;
  retention?: RetentionSummary;
  initialCount?: number;
  onRestartSession?: () => void;
}

export function SessionSummary({
  cardsReviewed,
  xpEarned,
  accuracyPercent,
  retention,
  initialCount,
  onRestartSession,
}: SessionSummaryProps) {
  if (retention) {
    return (
      <section className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-stone-200 bg-white p-6 sm:p-8">
        <h2 className="text-2xl font-bold text-stone-900">Сесію завершено</h2>
        <p className="text-stone-600">У початковому маршруті було {initialCount ?? 0} різних завдань. Повтори не збільшують це число.</p>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {([
            ["Самостійно перевірено", retention.independent],
            ["Із допомогою або частково", retention.assisted],
            ["Поки не згадав", retention.failed],
            ["Очікують перевірки", retention.pending],
            ["Відкладено", retention.deferred],
            ["Нараховано XP", retention.xp_awarded],
          ] as const).map(([label, value]) => (
            <div key={label} className="rounded-xl bg-stone-50 p-3">
              <dt className="text-xs text-stone-600">{label}</dt><dd className="text-2xl font-bold text-stone-900">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-stone-600">Наступні терміни визначені за результатами збережених спроб. Недоступна перевірка не зарахована як успіх.</p>
        <Link href="/current" className="inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white">До навчання</Link>
      </section>
    );
  }
  return (
    <div className="bg-white border border-stone-200/90 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto shadow-xs space-y-8 animate-in zoom-in-95 duration-200">
      {/* Trophy / Success Icon */}
      <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shadow-xs">
        <Award className="w-10 h-10" />
      </div>

      <div className="space-y-2">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          Сесію повторення завершено!
        </h2>
        <p className="text-sm text-stone-600 leading-relaxed max-w-md mx-auto">
          Активне пригадування зміцнило ментальні моделі та захистило вивчені знання від кривої забування Еббінгауза.
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
        <div className="space-y-1">
          <div className="text-2xl font-black text-stone-900">{cardsReviewed ?? 0}</div>
          <div className="text-xs text-stone-500 font-medium">Опрацьовано</div>
        </div>
        <div className="space-y-1 border-x border-stone-200">
          <div className="text-2xl font-black text-emerald-600">{accuracyPercent ?? 0}%</div>
          <div className="text-xs text-stone-500 font-medium">Точність recall</div>
        </div>
        <div className="space-y-1">
          <div className="text-2xl font-black text-amber-600">+{xpEarned ?? 0}</div>
          <div className="text-xs text-stone-500 font-medium">Балів XP</div>
        </div>
      </div>

      {/* CTA Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link
          href="/current"
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-xs transition-all"
        >
          <span>До вивчення курсу</span>
          <ArrowRight className="w-4 h-4" />
        </Link>

        {onRestartSession && (
          <button
            type="button"
            onClick={onRestartSession}
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-2xs cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
            <span>Переглянути ще раз</span>
          </button>
        )}
      </div>
    </div>
  );
}
