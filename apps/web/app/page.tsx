"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { Code2, Target, Brain, ArrowRight, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { REVIEW_DEMO_SIGNUP_HREF } from "@/lib/reviewSignupIntent";
import { PublicLanguageChoice } from "./PublicLanguageChoice";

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
    <section id="review-demo" aria-labelledby="demo-title" tabIndex={-1} className="min-w-0 w-full scroll-mt-4 rounded-2xl bg-stone-950 p-4 text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 sm:p-7">
      <h2 id="demo-title" className="text-xl font-bold text-emerald-300">{t.challenge}</h2>
      <p className="mt-3 text-sm text-stone-200">{t.requirement}</p>
      <pre className="mt-4 whitespace-pre-wrap break-all rounded-lg border border-stone-700 bg-stone-900 p-4 text-sm leading-relaxed text-emerald-200"><code>{"def reserve(order_id):\n    reservations.append(order_id)"}</code></pre>
      <p className="mt-3 text-sm text-stone-200"><code>reserve("A17") × 2</code> · {t.expected}</p>
      {actual === null ? <button type="button" onClick={run} className="mt-4 min-h-12 w-full rounded-lg bg-emerald-300 px-4 font-bold text-stone-950 hover:bg-emerald-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{t.run}</button> : <>
        <div ref={resultRef} tabIndex={-1} className="mt-3 rounded-lg border border-amber-400/50 bg-amber-400/10 p-3 text-sm text-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{t.failed} {t.actual} {actual}</div>
        <fieldset className="mt-4 min-w-0">
          <legend className="font-semibold">{t.question}</legend>
          <div className="mt-2 grid gap-2">
            {(["accept", "revise"] as const).map((choice) => (
              <label key={choice} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-stone-500 p-3 text-left text-sm hover:bg-stone-800 has-[:checked]:border-emerald-300 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white">
                <input type="radio" name="reservation-review-decision" checked={decision === choice} onChange={() => setDecision(choice)} className="size-5 shrink-0 accent-emerald-300" />
                <span className="min-w-0 break-words">{t[choice]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div role="status" aria-atomic="true" className="mt-3 text-sm leading-relaxed">{decision === "revise" ? <p className="text-emerald-200">{t.right}</p> : decision === "accept" ? <p className="text-amber-200">{t.wrong}</p> : null}</div>
        {decision && <div className="mt-4 space-y-2 border-t border-stone-700 pt-4">
          <p className="text-sm text-stone-300">{decision === "revise" ? t.nextRight : t.nextWrong}</p>
          <Link href={REVIEW_DEMO_SIGNUP_HREF} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 text-center text-sm font-bold text-stone-950 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            {decision === "revise" ? t.continueRight : t.continueWrong}<ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>}
      </>}
      <p className="mt-4 text-xs text-stone-400">{t.demo}</p>
      <Link href="/review-challenge" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-200 underline focus-visible:outline-2 focus-visible:outline-white">{locale === "en" ? "Try three more review cases →" : "Спробувати ще три випадки рев’ю →"}</Link>
    </section>
  );
}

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
    return <main className="min-h-screen bg-stone-50 p-6"><p role="status" className="text-sm text-stone-600">{locale === "en" ? "Opening your dashboard…" : "Відкриваємо вашу панель…"}</p></main>;
  }

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="py-4 px-4 sm:px-8 border-b border-stone-200 bg-white flex flex-wrap gap-2 justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">CP</div>
          <span className="font-semibold text-lg tracking-tight">career/path</span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
          <PublicLanguageChoice />
          <Link href="/login" className="inline-flex min-h-11 items-center justify-center rounded-md px-4 py-2 text-sm font-medium text-stone-900 hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-indigo-500">{locale === "en" ? "Sign in" : "Увійти"}</Link>
          <Link href="/register" className="inline-flex min-h-11 items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500">{locale === "en" ? "Register" : "Реєстрація"}</Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center py-10 sm:py-16 px-4">
        <div className="grid w-full max-w-6xl gap-8 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-6">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-700">{locale === "en" ? "Python Backend · Open source · Alpha" : "Python Backend · Відкритий код · Alpha"}</p>
          <h1 className="text-3xl break-words text-balance font-extrabold tracking-tight text-stone-900 sm:text-5xl">
            {t.title}
          </h1>
          <p className="text-lg text-stone-600 max-w-2xl">
            {t.intro}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-4">
            <Link href="/register" className="group inline-flex min-h-12 max-w-full items-center justify-center gap-2 rounded-md bg-indigo-600 px-5 py-2 text-center font-medium text-white shadow-sm hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500">
              {locale === "en" ? "Start learning" : "Почати навчання"}
              <ArrowRight className="size-5 shrink-0 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
            </Link>
            <a href="#review-demo" className="inline-flex min-h-11 items-center text-sm font-semibold text-indigo-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700">{locale === "en" ? "Try a review" : "Спробувати рев’ю"}</a>
          </div>
        </div>
        <RetryReview />
        </div>

        <section aria-labelledby="workflow-title" className="mt-12 w-full max-w-6xl">
          <h2 id="workflow-title" className="mb-4 text-center text-2xl font-bold text-stone-900">{locale === "en" ? "What you can practise in Career Path" : "Що можна тренувати в Career Path"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4 text-indigo-600">
              <Target className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">{locale === "en" ? "Define and review a change" : "Сформулювати й перевірити зміни"}</h3>
            <p className="text-stone-600 text-sm">{locale === "en" ? "Build prompts and acceptance criteria in the AI Workbench; keep the Python Backend roadmap as your foundation." : "У AI-майстерні підготуй запити й критерії приймання; опановуй основи за картою Python Backend."}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-600">
              <Code2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">{locale === "en" ? "Diagnose a bug" : "Знайти причину бага"}</h3>
            <p className="text-stone-600 text-sm">{locale === "en" ? "In the Debugging Lab, compare hypotheses against simulated logs and choose the experiment that distinguishes them." : "У лабораторії дебагу зістав гіпотези з навчальними логами й обери показовий експеримент."}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4 text-amber-600">
              <Brain className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">{locale === "en" ? "Verify what you know" : "Перевірити власні знання"}</h3>
            <p className="text-stone-600 text-sm">{locale === "en" ? "Answer without hints, see the observed evidence and practise fresh examples for gaps when available." : "Відповідай без підказок, переглядай докази й практикуй нові приклади для прогалин, коли вони доступні."}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4 text-indigo-600"><SlidersHorizontal className="w-6 h-6" aria-hidden="true" /></div>
            <h3 className="text-lg font-bold mb-2">{locale === "en" ? "Compare AI models" : "Порівняти AI-моделі"}</h3>
            <p className="text-stone-600 text-sm">{locale === "en" ? "Use your configured model and test responses on the same synthetic review case, without claiming a universal ranking." : "Перевір відповіді налаштованих моделей на одному синтетичному прикладі, без загального рейтингу."}</p>
          </div>
          </div>
        </section>
      </main>
    </div>
  );
}
