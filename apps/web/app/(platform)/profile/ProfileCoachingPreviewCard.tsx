"use client";

import { useEffect, useRef, useState } from "react";
import { api, type ProfileCoachingPreview } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { isProfileOffline } from "./connection";

type Result = { epoch: number; data: ProfileCoachingPreview };

export function validateProfileCoachingPreview(receipt: unknown): ProfileCoachingPreview | null {
  if (!receipt || typeof receipt !== "object") return null;
  const row = receipt as Record<string, unknown>;
  if (Object.keys(row).sort().join(",") !== "coaching_metadata,evidence_count,retention_enabled,snapshot" ||
      typeof row.retention_enabled !== "boolean" || row.snapshot !== true ||
      typeof row.evidence_count !== "number" || !Number.isInteger(row.evidence_count) ||
      row.evidence_count < 0 || row.evidence_count > 12) return null;
  const count = row.evidence_count;
  if (!row.retention_enabled || count === 0) {
    if (count !== 0 || row.coaching_metadata !== null) return null;
    return { retention_enabled: row.retention_enabled, evidence_count: 0, coaching_metadata: null, snapshot: true };
  }
  const metadata = row.coaching_metadata;
  if (!metadata || typeof metadata !== "object") return null;
  const m = metadata as Record<string, unknown>;
  if (Object.keys(m).sort().join(",") !== "criteria,ref,topic,verdict" ||
      m.ref !== "E1" || typeof m.topic !== "string" ||
      (m.verdict !== "correct" && m.verdict !== "partial" && m.verdict !== "incorrect") ||
      !Array.isArray(m.criteria) || m.criteria.length > 8 ||
      m.criteria.some(item => typeof item !== "string" || !/^[\p{L}\p{N}_.-]{1,64}=(met|partial|missed)$/u.test(item))) return null;
  return {
    retention_enabled: true, evidence_count: count, snapshot: true,
    coaching_metadata: { ref: "E1", topic: m.topic, verdict: m.verdict, criteria: [...m.criteria] },
  };
}

export function ProfileCoachingPreviewCard({ offline, disabled }: { offline: boolean; disabled: boolean }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const epoch = useAuthStore(state => state.sessionEpoch);
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const active = useRef(false);
  const requestEpoch = useRef<number | null>(null);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const load = async () => {
    if (disabled || offline || isProfileOffline() || requestEpoch.current === epoch || !isCurrentAuthSession(epoch)) return;
    requestEpoch.current = epoch;
    setResult(null); setPending(epoch); setFailed(null);
    try {
      const data = await api.previewProfileCoaching();
      if (!active.current || !isCurrentAuthSession(epoch)) return;
      const confirmed = validateProfileCoachingPreview(data);
      if (!confirmed) throw new Error("Profile preview not confirmed");
      setResult({ epoch, data: confirmed });
    } catch {
      if (active.current && isCurrentAuthSession(epoch)) setFailed(epoch);
    } finally {
      if (requestEpoch.current === epoch) requestEpoch.current = null;
      if (active.current && isCurrentAuthSession(epoch)) setPending(null);
    }
  };
  const data = result?.epoch === epoch ? result.data : null;
  const busy = pending === epoch;
  return <section className="min-w-0 space-y-2 rounded-lg bg-stone-50 p-3 text-sm [overflow-wrap:anywhere]">
    <h3 className="font-semibold">{t("Що саме може отримати AI?", "What could AI receive?")}</h3>
    <p className="text-stone-600">{t("Попередній перегляд лише читає дані з Career Path, не зв’язується з AI та не створює звіт.", "Preview only reads data from Career Path. It does not contact AI or create a report.")}</p>
    <button type="button" disabled={offline || disabled || busy} onClick={() => void load()}
      className="min-h-11 max-w-full rounded-lg border border-indigo-300 bg-white px-3 py-2 font-semibold text-indigo-800 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
      {busy ? t("Завантаження…", "Loading…") : data ? t("Оновити перегляд", "Refresh preview") : t("Переглянути дані", "Preview metadata")}
    </button>
    {busy && <p role="status">{t("Шукаємо перевірені відповіді…", "Looking up verified answers…")}</p>}
    {failed === epoch && <p role="alert" className="text-rose-800">{t("Перегляд не підтверджено. Спробуйте ще раз.", "Preview could not be confirmed. Try again.")}</p>}
    {offline && <p role="status" className="text-amber-800">{t("Немає з’єднання. Оновіть після відновлення.", "Offline. Refresh after reconnecting.")}</p>}
    {data && <div className="space-y-2">
      <p>{t("Поточна вибірка:", "Current sample:")} {data.evidence_count} / 12 {t("перевірених відповідей.", "verified answers.")}</p>
      <p className="text-xs text-amber-900">{t("Це знімок на зараз. Якщо ви сформуєте звіт пізніше, сервер заново вибере актуальні докази; вони можуть змінитися.", "This is a snapshot now. If you generate a report later, the server selects current evidence again; it may change.")}</p>
      {!data.retention_enabled ? <p>{t("Доказове повторення вимкнено.", "Verified review is disabled.")}</p>
        : !data.coaching_metadata ? <p>{t("Немає придатної перевіреної відповіді для підказки AI.", "There is no eligible verified answer for AI coaching.")}</p>
          : <><p className="font-medium">{t("Метадані однієї спроби (без ідентифікатора спроби):", "One attempt’s metadata (no attempt identifier):")}</p>
            <pre className="whitespace-pre-wrap break-words rounded-md border border-stone-200 bg-white p-2 text-xs">{JSON.stringify(data.coaching_metadata, null, 2)}</pre>
          </>}
    </div>}
  </section>;
}
