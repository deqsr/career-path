"use client";

import * as React from "react";
import { isCurrentAuthSession } from "@/lib/store";

type Locale = "en" | "uk";
type Handoff = {
  locale: Locale;
  question: string;
  answer: string;
  review?: ReadonlyArray<{ point: string; marked: boolean }>;
};

// Treat all authored and learner text as verbatim data in Markdown. In
// particular, pasted markup, links and fence delimiters cannot become HTML.
function verbatim(text: string): string {
  return text.replace(/\r\n?/g, "\n").split("\n").map(line => "    " + line).join("\n");
}

export function formatPracticeHandoff({ locale, question, answer, review }: Handoff): string {
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const sections = [
    "# " + tr("Практика співбесіди", "Interview practice"),
    tr("Особиста чернетка практики. Це не оцінка ШІ, не перевірені докази й не підтвердження навички.",
      "Personal practice draft. Not AI feedback, verified evidence or demonstrated mastery."),
    "## " + tr("Запитання", "Question"),
    verbatim(question),
    "## " + tr("Моя чернетка відповіді", "My answer draft"),
    verbatim(answer),
  ];
  if (review?.length) {
    sections.push("## " + tr("Мої спостереження (самооцінка, не перевірка)", "My observations (self-review, not verification)"));
    for (const [index, observation] of review.entries()) {
      sections.push(
        "### " + (index + 1) + ". " + (observation.marked
          ? tr("Самостійно позначено", "Self-marked")
          : tr("Не позначено", "Not marked")),
        verbatim(observation.point),
      );
    }
  }
  sections.push("## " + tr("Наступна спроба", "Next round"),
    tr("Що пояснити точніше? Який приклад або перевірку додати?", "What should I explain more clearly? Which example or check should I add?"));
  return sections.join("\n\n") + "\n";
}

type DownloadStatus = "requested" | "failed" | "changed" | "empty";

export function downloadPracticeHandoff(epoch: number, handoff: Handoff): DownloadStatus {
  if (!isCurrentAuthSession(epoch)) return "changed";
  if (!handoff.answer.trim()) return "empty";
  let url: string | undefined;
  let link: HTMLAnchorElement | undefined;
  try {
    const content = formatPracticeHandoff(handoff);
    url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
    link = document.createElement("a");
    link.href = url;
    link.download = "interview-practice.md";
    link.hidden = true;
    document.body.appendChild(link);
    // Check immediately before handing private text to the browser.
    if (!isCurrentAuthSession(epoch)) return "changed";
    link.click();
    return "requested";
  } catch {
    return "failed";
  } finally {
    link?.remove();
    // Allow the browser to consume the download URL before releasing it.
    if (url) {
      const objectUrl = url;
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }
  }
}

export function PracticeHandoff({ epoch, locale, question, answer, review }: Handoff & { epoch: number }) {
  const [includeReview, setIncludeReview] = React.useState(false);
  const [status, setStatus] = React.useState<DownloadStatus | null>(null);
  const helpId = React.useId();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const message = status === "requested" ? tr("Запит на завантаження надіслано браузеру.", "Download requested in your browser.")
    : status === "changed" ? tr("Сеанс змінено. Файл не створено.", "Session changed. No file was downloaded.")
    : status === "failed" ? tr("Не вдалося завантажити файл. Чернетка не змінена.", "Could not download the file. Your draft is unchanged.")
    : status === "empty" ? tr("Спочатку введіть відповідь.", "Enter an answer first.") : "";
  return (
    <div className="min-w-0 space-y-2 border-t border-border pt-3">
      <p className="text-sm font-semibold text-text-primary">{tr("Заберіть відповідь із собою", "Take your answer with you")}</p>
      <p id={helpId} className="text-[13px] leading-relaxed text-text-secondary">
        {tr("Лише поточне запитання й ваша чернетка. Нічого не надсилається до ШІ чи на сервер. Файл залишається на вашому пристрої після виходу; не діліться ним, якщо відповідь містить приватні дані.",
          "Only this question and your draft. Nothing is sent to AI or the server. The file remains on your device after sign-out; do not share it if your answer contains private information.")}
      </p>
      {!!review?.length && (
        <label className="flex min-h-11 items-center gap-2 text-sm text-text-secondary">
          <input type="checkbox" checked={includeReview} className="size-5 shrink-0 accent-primary"
            onChange={e => { setIncludeReview(e.target.checked); setStatus(null); }} />
          {tr("Додати мої позначки самооцінки (не підтверджують навичку)", "Include my self-review marks (not verified skill)")}
        </label>
      )}
      <button type="button" aria-describedby={helpId} disabled={!answer.trim()}
        onClick={() => setStatus(downloadPracticeHandoff(epoch, {
          locale, question, answer, review: includeReview ? review : undefined,
        }))}
        className="min-h-11 rounded-md border border-control-border bg-surface-raised px-3 py-2 text-[13px] font-semibold text-primary-ink hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">
        {tr("Завантажити чернетку (.md)", "Download draft (.md)")}
      </button>
      <p role="status" className="text-[13px] leading-relaxed text-text-secondary">{message}</p>
    </div>
  );
}
