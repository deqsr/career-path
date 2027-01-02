"use client";
import * as React from "react";
import { api } from "@/lib/api";
import { isCurrentAuthSession } from "@/lib/store";
import RevisitComparisonPanel, { type RevisitComparison } from "../profile/evidence/RevisitComparisonPanel";

export default function RevisitObservations({ sessionEpoch, locale, offline }: { sessionEpoch: Parameters<typeof isCurrentAuthSession>[0]; locale: "en" | "uk"; offline: boolean }) {
  const [result, setResult] = React.useState<RevisitComparison | null>(null);
  const [status, setStatus] = React.useState<"idle" | "loading" | "error" | "ready">("idle");
  const sequence = React.useRef(0);
  const inFlight = React.useRef(false);
  const t = (en: string, uk: string) => locale === "en" ? en : uk;

  React.useEffect(() => {
    const invalidate = () => {
      sequence.current += 1;
      inFlight.current = false;
      setStatus(current => current === "idle" ? current : "error");
    };
    window.addEventListener("offline", invalidate);
    return () => {
      sequence.current += 1;
      inFlight.current = false;
      window.removeEventListener("offline", invalidate);
    };
  }, []);
  async function load() {
    if (inFlight.current || offline || navigator.onLine === false || !isCurrentAuthSession(sessionEpoch)) return;
    inFlight.current = true;
    const ticket = ++sequence.current;
    const valid = () => sequence.current === ticket && isCurrentAuthSession(sessionEpoch) && navigator.onLine !== false;
    setStatus("loading");
    try {
      const data = await api.getRevisitComparison();
      if (valid()) { setResult(data); setStatus("ready"); }
    } catch {
      if (valid()) setStatus("error");
    } finally {
      if (sequence.current === ticket) inFlight.current = false;
    }
  }

  if (!isCurrentAuthSession(sessionEpoch)) return null;
  return <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
    <h2 className="font-bold">{t("Compare repeat attempts", "Порівняйте повторні спроби")}</h2>
    <p className="text-sm text-stone-600">{t("Optional comparison of comparable pairs at 7–20 and 21+ days. Loads only when requested.", "Необов’язкове порівняння зіставних пар через 7–20 і 21+ днів. Завантажується лише за запитом.")}</p>
    <button type="button" disabled={status === "loading" || offline} onClick={load} className="min-h-11 font-semibold text-indigo-700 underline disabled:opacity-50">{status === "idle" ? t("Load comparison", "Завантажити порівняння") : t("Refresh comparison", "Оновити порівняння")}</button>
    <p role="status" className="text-sm text-stone-600">{offline ? t("Offline. Retry after reconnecting.", "Немає з’єднання. Повторіть після підключення.") : status === "loading" ? t("Loading observations…", "Завантажуємо спостереження…") : status === "error" ? t("Comparison unavailable. Retry manually.", "Порівняння недоступне. Повторіть вручну.") : ""}</p>
    {result && (offline || status !== "ready") && <p className="text-xs text-amber-800">{t("Previous comparison; freshness unconfirmed.", "Попереднє порівняння; актуальність не підтверджено.")}</p>}
    {result && <RevisitComparisonPanel data={result} locale={locale} />}
  </section>;
}
