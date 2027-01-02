"use client";
import * as React from "react";
import { api, ApiError } from "@/lib/api";
import { isCurrentAuthSession } from "@/lib/store";
import WeeklyReviewGoal, { type WeeklyReviewProgress } from "./WeeklyReviewGoal";

type Status = "idle" | "loading" | "error" | "disabled" | "ready";

export default function WeeklyReviewObservations({ sessionEpoch, locale, offline }: { sessionEpoch: Parameters<typeof isCurrentAuthSession>[0]; locale: "en" | "uk"; offline: boolean }) {
  const [data, setData] = React.useState<WeeklyReviewProgress | null>(null);
  const [status, setStatus] = React.useState<Status>("idle");
  const sequence = React.useRef(0);
  const inFlight = React.useRef(false);
  const t = (en: string, uk: string) => locale === "en" ? en : uk;

  React.useEffect(() => {
    const invalidate = () => {
      sequence.current += 1;
      inFlight.current = false;
      setData(null);
      setStatus(current => current === "idle" ? "idle" : "error");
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
    setData(null);
    setStatus("loading");
    try {
      const result = await api.getWeeklyReviewProgress();
      if (valid()) { setData(result); setStatus("ready"); }
    } catch (error) {
      if (valid()) setStatus(error instanceof ApiError && error.status === 404 ? "disabled" : "error");
    } finally {
      if (sequence.current === ticket) inFlight.current = false;
    }
  }

  if (!isCurrentAuthSession(sessionEpoch)) return null;
  return <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
    <WeeklyReviewGoal locale={locale} status={offline && status !== "idle" ? "error" : status} data={offline ? null : data} />
    {offline && <p role="status" className="text-sm text-stone-600">{t("Offline. Reconnect and load current observations manually.", "Немає з’єднання. Підключіться й завантажте актуальні спостереження вручну.")}</p>}
    <button type="button" disabled={offline || status === "loading"} onClick={load} className="min-h-11 font-semibold text-indigo-700 underline disabled:opacity-50">{status === "idle" ? t("Load weekly observations", "Завантажити спостереження за тиждень") : t("Refresh weekly observations", "Оновити спостереження за тиждень")}</button>
  </section>;
}
