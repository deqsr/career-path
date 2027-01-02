"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { isDashboardOffline } from "./connection";

type Receipt = { epoch: number; daily: boolean; practice: boolean };
type Phase = "loading" | "ready" | "stale" | "error" | "disabled";

function nullableId(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && value.trim().length > 0);
}

export function UnfinishedSessions({ offline, reload }: { offline: boolean; reload: number }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const epoch = useAuthStore(state => state.sessionEpoch);
  const [receipt, setReceipt] = React.useState<Receipt | null>(null);
  const [phase, setPhase] = React.useState<Phase>("loading");
  const [retry, setRetry] = React.useState(0);
  const generation = React.useRef(0);

  React.useEffect(() => {
    const invalidate = () => {
      generation.current += 1;
      setPhase("stale");
    };
    window.addEventListener("offline", invalidate);
    return () => window.removeEventListener("offline", invalidate);
  }, []);

  // Independent, read-only source. A slow/failed session lookup must not
  // hold back the dashboard's other learning or evidence cards.
  React.useEffect(() => {
    if (isDashboardOffline()) { setPhase("stale"); return; }
    if (!isCurrentAuthSession(epoch)) return;
    let active = true;
    const ticket = ++generation.current;
    const valid = () => active && ticket === generation.current && isCurrentAuthSession(epoch) && !isDashboardOffline();
    setPhase("loading");
    api.retentionHome().then(home => {
      if (!valid()) return;
      if (!nullableId(home.active_session_id) || !nullableId(home.active_practice_session_id)) {
        throw new Error("Session state not confirmed");
      }
      // Only retain whether an account-scoped session was reported. The
      // actual ID and resume action belong to the current Reviews page.
      setReceipt({ epoch, daily: home.active_session_id !== null, practice: home.active_practice_session_id !== null });
      setPhase("ready");
    }).catch(failure => {
      if (!valid()) return;
      if (failure instanceof ApiError && failure.code === "retention_not_enabled") {
        setReceipt(null);
        setPhase("disabled");
      } else setPhase("error");
    });
    return () => { active = false; };
  }, [epoch, reload, retry]);

  const current = receipt?.epoch === epoch ? receipt : null;
  const fresh = phase === "ready" && !offline;
  const hasUnfinished = Boolean(current?.daily || current?.practice);
  // A fresh empty result does not need another dashboard card. Unknown,
  // stale and failed results are never described as an empty history.
  if (phase === "disabled" || (fresh && current && !hasUnfinished)) return null;
  const check = () => {
    if (!isDashboardOffline() && phase !== "loading" && isCurrentAuthSession(epoch)) setRetry(value => value + 1);
  };

  return (
    <section aria-label={t("Незавершені сесії", "Unfinished sessions")}
      className="min-w-0 space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 sm:p-5">
      <h2 className="font-bold text-stone-900">{t("Незавершені сесії", "Unfinished sessions")}</h2>
      {phase === "loading" && !offline && <p role="status" className="text-sm text-stone-600">{t("Перевіряємо наявність незавершених сесій…", "Checking for unfinished sessions…")}</p>}
      {phase === "error" && <p role="alert" className="text-sm text-amber-900">{t("Не вдалося підтвердити незавершені сесії.", "Could not confirm unfinished sessions.")}</p>}
      {!fresh && phase !== "loading" && <p role="status" className="text-sm text-amber-900">{t(
        "Попередній стан сесій не підтверджено. Оновіть його вручну після відновлення зв’язку.",
        "Previous session status is unconfirmed. Check again manually after reconnecting.",
      )}</p>}
      {hasUnfinished && <ul className="space-y-1 text-sm font-medium text-stone-800">
        {current?.daily && <li>{fresh ? t("Щоденне повторення не завершено.", "Daily review is unfinished.") : t("Раніше щоденне повторення було незавершеним.", "Daily review was previously unfinished.")}</li>}
        {current?.practice && <li>{fresh ? t("Практику закріплення не завершено.", "Transfer practice is unfinished.") : t("Раніше практика закріплення була незавершеною.", "Transfer practice was previously unfinished.")}</li>}
      </ul>}
      {fresh && hasUnfinished ? <>
        <p className="text-sm text-stone-600">{current?.daily && current?.practice
          ? t("Це окремі сесії. У повтореннях оберіть «Продовжити сесію» або «Продовжити практику».", "These are separate sessions. In Reviews choose Resume session or Resume practice.")
          : current?.daily ? t("У повтореннях оберіть «Продовжити сесію».", "In Reviews choose Resume session.")
          : t("У повтореннях оберіть «Продовжити практику».", "In Reviews choose Resume practice.")}{" "}
          {t("Перехід не запускає нову сесію.", "Opening this page does not start another session.")}</p>
        <Link href="/reviews" onClick={event => {
          if (isDashboardOffline() || !isCurrentAuthSession(epoch)) event.preventDefault();
        }} className="inline-flex min-h-11 max-w-full items-center justify-center rounded-lg bg-indigo-700 px-4 py-2 text-sm text-center font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500">
          {t("До повторень: продовжити", "Open Reviews to resume")}
        </Link>
      </> : phase !== "loading" && <button type="button" disabled={offline} onClick={check}
        className="min-h-11 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-800 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
        {t("Перевірити сесії ще раз", "Check sessions again")}
      </button>}
    </section>
  );
}
