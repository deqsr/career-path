"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { REVIEW_DEMO_SIGNUP_HREF } from "@/lib/reviewSignupIntent";
import { PublicEditorialHeader } from "./PublicEditorialChrome";
import styles from "./publicEditorial.module.css";

const copy = {
  uk: { title: "AI пише код. Ти вирішуєш, чи можна його випускати.", intro: "Навчися ставити задачі AI, читати зміни, знаходити помилки та перевіряти результат — не просто копіювати відповіді.", challenge: "Перевір зміни за 30 секунд", requirement: "Вимога: повторний запит за тим самим замовленням не має резервувати товар двічі.", expected: "Очікується: 1 резерв", run: "Запустити сценарій", actual: "Фактично:", failed: "Перевірка не пройшла.", question: "Що ти зробиш?", accept: "Прийняти зміни", revise: "Вимагати захисту від повторного резерву", wrong: "Не приймай зміни: вони порушують вимогу.", right: "Так. Попроси AI перевіряти ідентифікатор замовлення, резервувати атомарно й додати тест повторного запиту.", demo: "Демонстрація, без балів та запуску коду відвідувача.", continueRight: "Продовжити: навчитись перевіряти зміни", continueWrong: "Навчитись знаходити такі помилки", nextRight: "У курсі ти потренуєшся формулювати вимоги, перевіряти поведінку й фіксувати докази.", nextWrong: "Одна помилка в демонстрації не є оцінкою твоїх знань. Спробуй ще раз або почни з основ." },
  en: { title: "AI writes code. You decide whether it is safe to ship.", intro: "Learn to specify tasks for AI, read changes, spot errors and verify results — not just copy answers.", challenge: "Review a change in 30 seconds", requirement: "Requirement: a repeated request for the same order must not reserve stock twice.", expected: "Expected: 1 reservation", run: "Run scenario", actual: "Actual:", failed: "Check failed.", question: "What would you do?", accept: "Accept changes", revise: "Require protection from double reservation", wrong: "Don't accept: the change violates the requirement.", right: "Correct. Ask AI to check order identity, reserve atomically and add a repeated-request test.", demo: "Demonstration only; no mastery points or visitor code execution.", continueRight: "Continue learning to verify changes", continueWrong: "Learn to find mistakes like this", nextRight: "In the course, practise defining requirements, checking behavior and recording evidence.", nextWrong: "One mistake in this demo is not a knowledge assessment. Try again or start with the foundations." },
} as const;

function RetryReview() {
  const { locale } = useTranslation();
  const t = copy[locale];
  const [actual, setActual] = React.useState<number | null>(null);
  const [decision, setDecision] = React.useState<"accept" | "revise" | null>(null);
  const resultRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (actual !== null) resultRef.current?.focus();
  }, [actual]);
  function run() {
    const reservations: string[] = [];
    for (const order of ["A17", "A17"]) reservations.push(order);
    setActual(reservations.length);
  }
  return (
    <section id="review-demo" aria-labelledby="demo-title" tabIndex={-1} className={`min-w-0 w-full scroll-mt-5 rounded-[8px] border border-border bg-surface-raised p-4 sm:p-7 lg:p-8 ${styles.disclosure}`}>
      <div className="flex items-center justify-between gap-3 border-b border-border pb-2.5 sm:pb-3">
        <p className={styles.eyebrow}>{locale === "en" ? "Hands-on review" : "Практичне рев’ю"}</p>
        <span className="font-mono text-xs text-text-muted" aria-hidden="true">{locale === "en" ? "01 / CASE" : "01 / КЕЙС"}</span>
      </div>
      <h2 id="demo-title" className="mt-3.5 text-[1.45rem] sm:mt-5 font-semibold leading-tight tracking-[-0.025em] sm:text-[1.8rem]">{t.challenge}</h2>
      <p className="mt-2.5 text-sm leading-relaxed text-text-secondary sm:mt-3">{t.requirement}</p>
      <div className={`mt-3.5 overflow-hidden sm:mt-5 ${styles.code}`}>
        <p className="border-b border-white/15 px-3 py-2 font-mono text-[0.6875rem] sm:px-3.5 sm:py-2.5 tracking-wide text-[#C6DACB]">{locale === "en" ? "ILLUSTRATIVE CODE · PYTHON" : "ПРИКЛАД КОДУ · PYTHON"}</p>
        <pre className="overflow-x-auto whitespace-pre p-3 text-sm leading-relaxed sm:p-3.5"><code>{"def reserve(order_id):\n    reservations.append(order_id)"}</code></pre>
      </div>
      <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-1.5 border-b border-border pb-3 text-sm sm:mt-4 sm:pb-4">
        <code className="break-all text-text-primary">reserve("A17") × 2</code>
        <span className="font-medium text-text-secondary">{t.expected}</span>
      </div>
      {actual === null ? <button type="button" onClick={run} className={`mt-3 inline-flex min-h-12 w-full items-center justify-between gap-3 px-4 sm:mt-4 text-sm font-semibold ${styles.primary}`}>
        {t.run}<ArrowRight size={18} aria-hidden="true" className="shrink-0" />
      </button> : <>
        <div ref={resultRef} tabIndex={-1} className={`mt-4 rounded-[6px] border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-950 ${styles.disclosure}`}>{t.failed} {t.actual} {actual}</div>
        <fieldset className="mt-4 min-w-0">
          <legend className="text-sm font-semibold">{t.question}</legend>
          <div className="mt-2 grid gap-2">
            {(["accept", "revise"] as const).map((choice) => (
              <label key={choice} className={`flex min-h-12 cursor-pointer items-center gap-3 p-3 text-left text-sm leading-snug ${styles.radio}`}>
                <input type="radio" name="reservation-review-decision" checked={decision === choice} onChange={() => setDecision(choice)} className="size-5 shrink-0" />
                <span className="min-w-0 break-words">{t[choice]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div role="status" aria-atomic="true" className="mt-3 text-sm leading-relaxed">{decision === "revise" ? <p className={styles.accent}>{t.right}</p> : decision === "accept" ? <p className="text-amber-900">{t.wrong}</p> : null}</div>
        {decision && <div className="mt-4 space-y-2 border-t border-border pt-4">
          <p className="text-sm leading-relaxed text-text-secondary">{decision === "revise" ? t.nextRight : t.nextWrong}</p>
          <Link href={REVIEW_DEMO_SIGNUP_HREF} className={`inline-flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm font-semibold ${styles.primary}`}>
            {decision === "revise" ? t.continueRight : t.continueWrong}<ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>}
      </>}
      <div className="mt-4 border-t border-border pt-4">
        <p className="text-xs leading-relaxed text-text-muted">{t.demo}</p>
        <Link href="/review-challenge" className={`mt-1 inline-flex min-h-11 items-center text-sm font-semibold underline ${styles.link}`}>{locale === "en" ? "Try three more review cases →" : "Спробувати ще три випадки рев’ю →"}</Link>
      </div>
    </section>
  );
}

const workflow = [
  {
    en: ["Define and review a change", "Build prompts and acceptance criteria in the AI Workbench; keep the Python Backend roadmap as your foundation."],
    uk: ["Сформулювати й перевірити зміни", "У AI-майстерні підготуй запити й критерії приймання; опановуй основи за картою Python Backend."],
  },
  {
    en: ["Diagnose a bug", "In the Debugging Lab, compare hypotheses against simulated logs and choose the experiment that distinguishes them."],
    uk: ["Знайти причину бага", "У лабораторії дебагу зістав гіпотези з навчальними логами й обери показовий експеримент."],
  },
  {
    en: ["Verify what you know", "Answer without hints, see the observed evidence and practise fresh examples for gaps when available."],
    uk: ["Перевірити власні знання", "Відповідай без підказок, переглядай докази й практикуй нові приклади для прогалин, коли вони доступні."],
  },
  {
    en: ["Compare AI models", "Use your configured model and test responses on the same synthetic review case, without claiming a universal ranking."],
    uk: ["Порівняти AI-моделі", "Перевір відповіді налаштованих моделей на одному синтетичному прикладі, без загального рейтингу."],
  },
] as const;

export default function LandingPage() {
  const router = useRouter();
  const { locale } = useTranslation();
  const t = copy[locale];
  const { isAuthenticated, hydrate } = useAuthStore();
  const [isHydrated, setIsHydrated] = React.useState(false);

  React.useEffect(() => {
    hydrate();
    setIsHydrated(true);
  }, [hydrate]);

  React.useEffect(() => {
    if (isHydrated && isAuthenticated) {
      router.push("/dashboard");
    }
  }, [isHydrated, isAuthenticated, router]);

  // Public marketing and the local demo can paint before browser-only auth
  // restoration. The same public markup renders during SSR and hydration.
  if (isHydrated && isAuthenticated) {
    return <main className="min-h-screen bg-surface p-6"><p role="status" className="text-sm text-text-secondary">{locale === "en" ? "Opening your dashboard…" : "Відкриваємо вашу панель…"}</p></main>;
  }

  const titleBreak = t.title.indexOf(".") + 1;
  return (
    <div className="min-h-screen bg-surface text-text-primary">
      <PublicEditorialHeader />
      <main className="mx-auto w-full max-w-[1280px] px-5 pb-12 pt-7 sm:px-8 sm:pb-16 sm:pt-14 lg:pt-16">
        <div className="grid min-w-0 gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-start lg:gap-14">
          <div className="min-w-0 lg:pt-5">
            <p className={styles.eyebrow}>{locale === "en" ? "Python Backend · Open source · Alpha" : "Python Backend · Відкритий код · Alpha"}</p>
            <h1 className="mt-4 break-words text-[2.25rem] font-semibold leading-[1.07] tracking-[-0.045em] sm:text-5xl lg:mt-6 lg:text-[clamp(3rem,4.6vw,4.375rem)]">
              <span className="block">{t.title.slice(0, titleBreak)}</span>{" "}<span className={`block ${styles.accent}`}>{t.title.slice(titleBreak).trim()}</span>
            </h1>
            <p className="mt-4 max-w-[34rem] text-base leading-[1.65] text-text-secondary sm:mt-6 sm:text-[1.125rem]">
              {t.intro}
            </p>
            <div className="mt-5 flex min-w-0 flex-wrap items-center gap-2 sm:mt-9 sm:gap-4">
              <Link href="/register" className={`inline-flex min-h-12 max-w-full items-center justify-center gap-2.5 px-4 py-2.5 text-center text-sm font-semibold sm:gap-3 sm:px-5 sm:text-base ${styles.primary}`}>
                {locale === "en" ? "Start learning" : "Почати навчання"}<ArrowRight className="size-5 shrink-0" aria-hidden="true" />
              </Link>
              <a href="#review-demo" className={`inline-flex min-h-12 items-center justify-center gap-2 px-2.5 text-sm font-semibold sm:px-4 sm:text-base ${styles.secondary}`}>{locale === "en" ? "Try a review" : "Спробувати рев’ю"}</a>
            </div>
          </div>
          <RetryReview />
        </div>

        <section aria-labelledby="workflow-title" className="mt-12 border-t border-border pt-6 sm:mt-16 sm:pt-8 lg:mt-20">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2 sm:mb-7">
            <h2 id="workflow-title" className="text-[1.65rem] font-semibold leading-tight tracking-[-0.03em] sm:text-[2rem]">{locale === "en" ? "What you can practise in Career Path" : "Що можна тренувати в Career Path"}</h2>
            <p className={styles.eyebrow}>{locale === "en" ? "Learning workflow" : "Навчальний процес"}</p>
          </div>
          <ol className="grid min-w-0 gap-x-6 sm:grid-cols-2 xl:grid-cols-4">
            {workflow.map((item, index) => (
              <li key={item.en[0]} className="grid min-w-0 grid-cols-[32px_minmax(0,1fr)] gap-x-3 border-t border-border py-5 sm:gap-x-4 xl:block">
                <p className={`pt-0.5 ${styles.eyebrow}`} aria-hidden="true">{String(index + 1).padStart(2, "0")}</p>
                <div className="min-w-0 xl:mt-3">
                  <h3 className="text-[1.1rem] font-semibold leading-snug tracking-[-0.025em]">{item[locale][0]}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">{item[locale][1]}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
