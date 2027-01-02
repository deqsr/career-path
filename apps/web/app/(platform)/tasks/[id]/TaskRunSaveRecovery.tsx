"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { isTaskOffline } from "@/components/tasks/connection";
import { inspectRunSaveSnapshot, type RunSaveSnapshot, type UnconfirmedRunSave } from "./runSaveSnapshotUtils";

export function TaskRunSaveRecovery({ run, taskId, code, locale, offline, busy, sessionCurrent }: {
  run: UnconfirmedRunSave;
  taskId: string;
  code: string;
  locale: "uk" | "en";
  offline: boolean;
  busy: boolean;
  sessionCurrent: () => boolean;
}) {
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const sequence = React.useRef(0);
  const pending = React.useRef(false);
  const [checking, setChecking] = React.useState<UnconfirmedRunSave | null>(null);
  const [checked, setChecked] = React.useState<{ run: UnconfirmedRunSave; result: RunSaveSnapshot } | null>(null);

  React.useEffect(() => {
    const invalidateTicket = () => {
      sequence.current++;
      pending.current = false;
    };
    const invalidate = () => {
      invalidateTicket();
      setChecking(null);
      setChecked(null);
    };
    // A previous online snapshot must not reappear automatically on reconnect.
    window.addEventListener("offline", invalidate);
    return () => {
      invalidateTicket();
      window.removeEventListener("offline", invalidate);
    };
  }, [run, taskId, sessionCurrent]);

  async function check() {
    if (busy || pending.current || offline || isTaskOffline() || !sessionCurrent()) return;
    const ticket = ++sequence.current;
    pending.current = true;
    setChecking(run);
    setChecked(null);
    const valid = () => ticket === sequence.current && sessionCurrent() && !isTaskOffline();
    try {
      // Deliberately read-only: never replay the earlier progress POST, rerun
      // learner code or replace editor text with the returned code.
      const response = await api.getTask(taskId);
      if (valid()) setChecked({ run, result: inspectRunSaveSnapshot(response, taskId, run.submittedCode) });
    } catch {
      if (valid()) setChecked({ run, result: { kind: "unconfirmed" } });
    } finally {
      if (ticket === sequence.current) {
        pending.current = false;
        if (sessionCurrent()) setChecking(null);
      }
    }
  }

  if (!sessionCurrent()) return null;
  const reading = checking === run;
  const snapshot = !offline && checked?.run === run ? checked.result : null;
  const status = snapshot?.kind === "snapshot" ? snapshot.status : null;
  return (
    <section aria-label={t("Check run progress save", "Перевірте збереження прогресу запуску")} className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <h2 className="font-semibold">{t("Run returned, progress save not confirmed", "Результат запуску отримано, збереження прогресу не підтверджено")}</h2>
      <p>{run.reason === "offline_before_save"
        ? t("No progress save was sent for this run because your browser went offline before the save.", "Запит збереження для цього запуску не було надіслано: браузер втратив з’єднання до збереження.")
        : t("The save response was not confirmed. The server may already have accepted the request; check its current state rather than rerunning just to find out.", "Відповідь збереження не підтверджено. Сервер міг уже прийняти запит; перевірте поточний стан, не запускаючи код повторно лише заради перевірки.")}</p>
      {code !== run.submittedCode && <p className="font-medium">
        {t("Your editor has changed. This check concerns the earlier submitted code, not the current editor.", "Редактор змінився. Перевірка стосується попереднього надісланого коду, а не поточного редактора.")}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" disabled={busy || reading || offline} onClick={check}>
          {reading ? t("Checking…", "Перевіряємо…") : t("Check saved server state", "Перевірити збережений стан сервера")}
        </Button>
        {offline && <span role="status" className="text-xs">{t("Reconnect, then check manually.", "Підключіться й перевірте вручну.")}</span>}
      </div>
      {snapshot?.kind === "unconfirmed" && <p role="status" className="rounded-lg border border-amber-200 bg-white p-3 text-sm">
        {t("The current server state could not be confirmed. No save claim can be made; try the read-only check again when connected.", "Поточний стан сервера не підтверджено. Збереження не можна підтвердити; повторіть перевірку лише для читання після підключення.")}
      </p>}
      {snapshot?.kind === "snapshot" && <div className="space-y-2 rounded-lg border border-amber-200 bg-white p-3" role="status">
        <p className="text-xs text-stone-700">{t("Status returned by the server on this check:", "Стан, повернутий сервером під час цієї перевірки:")}{" "}
          <span className="font-semibold">{status === "completed" ? t("Marked complete", "Позначено завершено") : status === "in_progress" ? t("In progress", "У процесі") : t("Not started", "Не розпочато")}</span>
        </p>
        <p className="font-medium">
          {snapshot.code === "matches" ? t("The returned code matches this exact submitted run.", "Повернутий код збігається саме з кодом цього запуску.")
            : snapshot.code === "different" ? t("The server returned different code. This does not confirm that this run was saved.", "Сервер повернув інший код. Це не підтверджує збереження цього запуску.")
              : snapshot.code === "missing" ? t("The server returned no submitted code. This run’s save is not confirmed.", "Сервер не повернув надісланий код. Збереження цього запуску не підтверджено.")
                : t("The returned code matches, but completed task detail can substitute the reference solution. This does not establish that your run was saved.", "Повернутий код збігається, але дані завершеної задачі можуть підставляти еталонне рішення. Це не підтверджує збереження вашого запуску.")}
        </p>
        <p className="text-xs text-stone-600">{t("This is the snapshot returned by the current read-only request, not proof that the earlier save request succeeded, or evidence of correctness or mastery.", "Це стан, повернутий поточним запитом лише для читання, а не підтвердження успіху попереднього запиту збереження чи доказ правильності або майстерності.")}</p>
      </div>}
      <p className="text-xs">{t("Checking does not rerun code, resubmit progress, or replace the editor.", "Перевірка не запускає код, не надсилає прогрес повторно й не замінює редактор.")}</p>
    </section>
  );
}
