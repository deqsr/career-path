"use client";

import * as React from "react";
import { isCurrentAuthSession } from "@/lib/store";

const FOLLOW_UP_SECONDS = 60;
type Round = {
  phase: "idle" | "running" | "paused" | "finished";
  remaining: number;
  deadline: number | null;
};

function timeLeft(deadline: number): number {
  return Math.min(FOLLOW_UP_SECONDS, Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
}

export function FollowUpRound({ epoch, locale, prompt, ready }: {
  epoch: number;
  locale: "en" | "uk";
  prompt: string;
  ready: boolean;
}) {
  const headingId = React.useId();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [round, setRound] = React.useState<Round>({ phase: "idle", remaining: FOLLOW_UP_SECONDS, deadline: null });

  React.useEffect(() => {
    if (round.deadline === null || !ready) return;
    const interval = window.setInterval(() => {
      setRound(prev => {
        if (prev.deadline === null) return prev;
        const remaining = timeLeft(prev.deadline);
        if (!remaining) return { phase: "finished", remaining: 0, deadline: null };
        return remaining === prev.remaining ? prev : { ...prev, remaining };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [round.deadline, ready]);

  const begin = () => {
    if (!ready || !isCurrentAuthSession(epoch)) return;
    setRound({ phase: "running", remaining: FOLLOW_UP_SECONDS, deadline: Date.now() + FOLLOW_UP_SECONDS * 1000 });
  };
  const togglePause = () => {
    if (!ready || !isCurrentAuthSession(epoch)) return;
    setRound(prev => {
      if (prev.phase === "running" && prev.deadline !== null) {
        const remaining = timeLeft(prev.deadline);
        return { phase: remaining ? "paused" : "finished", remaining, deadline: null };
      }
      if (prev.phase === "paused") return { ...prev, phase: "running", deadline: Date.now() + prev.remaining * 1000 };
      return prev;
    });
  };
  const finish = () => {
    if (!ready || !isCurrentAuthSession(epoch)) return;
    setRound(prev => ({
      phase: "finished", remaining: prev.deadline === null ? prev.remaining : timeLeft(prev.deadline), deadline: null,
    }));
  };
  const formattedTime = Math.floor(round.remaining / 60) + ":" + String(round.remaining % 60).padStart(2, "0");
  const active = round.phase === "running" || round.phase === "paused";

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3 rounded-xl border border-indigo-200 bg-white p-3 sm:p-4">
      <h4 id={headingId} className="font-semibold text-stone-900">{tr("Додаткове запитання для практики", "Follow-up practice question")}</h4>
      <p className="[overflow-wrap:anywhere] text-stone-800">{prompt}</p>
      <p className="text-xs leading-relaxed text-stone-600">{tr(
        "Відповідайте вголос, як на уточнення від інтерв’юера. Це окремий локальний раунд: без мікрофона, запису, ШІ чи оцінки. Він не змінює основну відповідь, таймер або самооцінку. Закриття еталона завершить цей раунд.",
        "Answer aloud as if an interviewer asked for a follow-up. This is a separate local round: no microphone, recording, AI or grade. It does not change the main answer, timer or self-rating. Hiding the reference ends this round.",
      )}</p>
      {!ready && <p className="text-xs text-amber-900">{tr("Спершу завершіть основну спробу.", "Finish the main attempt first.")}</p>}
      {round.phase !== "idle" && <div className="flex flex-wrap items-center gap-2">
        <span role="timer" aria-live="off" aria-label={tr("Час додаткового раунду", "Follow-up time remaining")}
          className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 font-mono text-lg font-semibold text-indigo-800">{formattedTime}</span>
        <span role="status" className="text-xs font-medium text-stone-600">{round.phase === "running"
          ? tr("Відповідайте зараз", "Answer now")
          : round.phase === "paused" ? tr("На паузі", "Paused")
          : tr("Раунд завершено", "Round complete")}</span>
      </div>}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {!active && <button type="button" disabled={!ready} onClick={begin}
          className="min-h-11 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
          {round.phase === "finished" ? tr("Повторити додаткове запитання", "Try follow-up again") : tr("Почати 60-секундний раунд", "Start 60-second follow-up")}
        </button>}
        {active && <>
          <button type="button" disabled={!ready} onClick={togglePause}
            className="min-h-11 rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-800 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
            {round.phase === "running" ? tr("Призупинити раунд", "Pause follow-up") : tr("Продовжити раунд", "Resume follow-up")}
          </button>
          <button type="button" disabled={!ready} onClick={finish}
            className="min-h-11 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
            {tr("Завершити раунд", "Finish follow-up")}
          </button>
        </>}
      </div>
      {round.phase === "finished" && <div className="rounded-lg bg-indigo-50 p-3 space-y-2">
        <p className="font-semibold text-indigo-950">{tr("Порівняйте своє пояснення", "Compare your explanation")}</p>
        <p className="text-xs text-stone-700">{tr(
          "Ось структура для обґрунтування рішення перед інтерв’юером. Це не еталон відповіді та не перевірка правильності.",
          "Use this structure to defend a decision to an interviewer. It is not a reference answer or correctness check.",
        )}</p>
        <ol className="list-decimal pl-5 space-y-1 text-sm text-stone-800">
          <li>{tr("Я б обрав …, тому що …", "I would choose … because …")}</li>
          <li>{tr("Головний компроміс …; я розглянув би альтернативу, якщо …", "The key trade-off is …; I would consider the alternative if …")}</li>
          <li>{tr("Я б перевірив це за допомогою … і очікував би …", "I would verify it with … and expect …")}</li>
          <li>{tr("Якщо результат відрізняється від прогнозу, я …", "If the result differs from my prediction, I would …")}</li>
        </ol>
      </div>}
    </section>
  );
}
