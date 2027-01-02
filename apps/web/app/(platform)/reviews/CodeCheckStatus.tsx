"use client";

import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { isBrowserOffline } from "@/components/review/connection";
import { Button } from "@/components/ui/Button";

type Status = Awaited<ReturnType<typeof api.getCodeCheckStatus>>["status"] | "unavailable";

const messages: Record<Status, readonly [string, string]> = {
  retention_disabled: [
    "Доказове повторення вимкнено на сервері. Перевірка коду недоступна.",
    "Evidence-based review is disabled on the server. Code checks are unavailable.",
  ],
  code_checks_disabled: [
    "Перевірки коду вимкнено в налаштуваннях сервера. Інші доступні питання можна виконувати.",
    "Code checks are disabled in server settings. Other available questions can still be answered.",
  ],
  reachable_unverified: [
    "Процес sandbox відповів на запит стану. Авторизацію, runtime і виконання коду не перевірено.",
    "The sandbox process answered the status request. Authentication, runtime and code checking remain unverified.",
  ],
  not_confirmed: [
    "Зв’язок із sandbox не підтверджено. Це технічний стан, а не помилка учня.",
    "Sandbox connectivity was not confirmed. This is a technical status, not a learner error.",
  ],
  unavailable: [
    "Перевірка стану недоступна на цьому сервері. Готовність перевіряча не підтверджено.",
    "Status check unavailable on this server. Checker readiness remains unconfirmed.",
  ],
};

export function CodeCheckStatus({ english, offline = false }: { english: boolean; offline?: boolean }) {
  const t = (uk: string, en: string) => english ? en : uk;
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);

  async function check() {
    if (locked.current || isBrowserOffline()) return;
    locked.current = true;
    setBusy(true);
    setStatus(null);
    try {
      const result = await api.getCodeCheckStatus();
      const known = result.status === "retention_disabled" || result.status === "code_checks_disabled" ||
        result.status === "reachable_unverified" || result.status === "not_confirmed";
      setStatus(known && result.checker_verified === false ? result.status : "not_confirmed");
    } catch (failure: unknown) {
      setStatus(failure instanceof ApiError && failure.status === 404 ? "unavailable" : "not_confirmed");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return <details className="rounded-lg border border-border bg-surface-raised px-3 text-sm">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold text-text-secondary focus-visible:ring-2 focus-visible:ring-primary-focus">{t("Стан перевірки коду", "Code check status")}</summary>
    <p className="my-2 text-xs text-stone-600">{t("Запит перевіряє лише стан процесу sandbox, без запуску коду. Він не змінює результати сесії.", "This checks only sandbox process liveness, without running code. It does not change your session results.")}</p>
    <Button type="button" variant="secondary" size="sm" className="min-h-11" onClick={check} disabled={busy || offline}>
      {busy ? t("Перевіряємо…", "Checking…") : t("Перевірити стан", "Check status")}
    </Button>
    <p role="status" className="mt-2 text-xs text-stone-700">
      {busy ? t("Очікуємо відповідь сервера…", "Waiting for the server…") :
        status ? messages[status][english ? 1 : 0] : t("У цій сесії стан ще не перевірено.", "Status has not been checked in this session.")}
    </p>
    <p className="mb-3 mt-2 text-xs text-stone-500">{t("Технічний збій перевірки не зараховується як помилка знань.", "A technical checker failure is not a knowledge failure.")}</p>
  </details>;
}
