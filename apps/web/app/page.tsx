"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Code2, Target, Brain, ArrowRight } from "lucide-react";
import { useTranslation } from "@/lib/i18n";

const copy = {
  uk: { title: "AI пише код. Ти вирішуєш, чи можна його випускати.", intro: "Навчися ставити задачі AI, читати зміни, знаходити помилки та перевіряти результат — не просто копіювати відповіді.", challenge: "Перевір зміни за 30 секунд", requirement: "Вимога: повторний запит за тим самим замовленням не має резервувати товар двічі.", expected: "Очікується: 1 резерв", run: "Запустити сценарій", actual: "Фактично:", failed: "Перевірка не пройшла.", question: "Що ти зробиш?", accept: "Прийняти зміни", revise: "Вимагати захисту від повторного резерву", wrong: "Не приймай зміни: вони порушують вимогу.", right: "Так. Попроси AI перевіряти ідентифікатор замовлення, резервувати атомарно й додати тест повторного запиту.", demo: "Демонстрація, без балів та запуску коду відвідувача." },
  en: { title: "AI writes code. You decide whether it is safe to ship.", intro: "Learn to specify tasks for AI, read changes, spot errors and verify results — not just copy answers.", challenge: "Review a change in 30 seconds", requirement: "Requirement: a repeated request for the same order must not reserve stock twice.", expected: "Expected: 1 reservation", run: "Run scenario", actual: "Actual:", failed: "Check failed.", question: "What would you do?", accept: "Accept changes", revise: "Require protection from double reservation", wrong: "Don't accept: the change violates the requirement.", right: "Correct. Ask AI to check order identity, reserve atomically and add a repeated-request test.", demo: "Demonstration only; no mastery points or visitor code execution." },
} as const;

function RetryReview() {
  const { locale } = useTranslation();
  const t = copy[locale];
  const [actual, setActual] = React.useState<number | null>(null);
  const [decision, setDecision] = React.useState<"accept" | "revise" | null>(null);
  function run() {
    const reservations: string[] = [];
    for (const order of ["A17", "A17"]) reservations.push(order);
    setActual(reservations.length);
  }
  return (
    <section id="review-demo" aria-labelledby="demo-title" className="min-w-0 w-full rounded-2xl bg-stone-950 p-5 text-white shadow-lg sm:p-7">
      <h2 id="demo-title" className="text-xl font-bold text-emerald-300">{t.challenge}</h2>
      <p className="mt-3 text-sm text-stone-200">{t.requirement}</p>
      <pre className="mt-4 overflow-x-auto rounded-lg border border-stone-700 bg-stone-900 p-4 text-sm leading-relaxed text-emerald-200"><code>{"def reserve(order_id):\n    reservations.append(order_id)"}</code></pre>
      <p className="mt-3 text-sm text-stone-200"><code>reserve("A17") × 2</code> · {t.expected}</p>
      {actual === null ? <button type="button" onClick={run} className="mt-4 min-h-12 w-full rounded-lg bg-emerald-300 px-4 font-bold text-stone-950 hover:bg-emerald-200">{t.run}</button> : <>
        <div role="status" className="mt-3 rounded-lg border border-amber-400/50 bg-amber-400/10 p-3 text-sm text-amber-200">{t.failed} {t.actual} {actual}</div>
        <p className="mt-4 font-semibold">{t.question}</p>
        <div className="mt-2 grid gap-2">
          <button type="button" aria-pressed={decision === "accept"} onClick={() => setDecision("accept")} className="min-h-12 rounded-lg border border-stone-500 p-3 text-left text-sm hover:bg-stone-800 aria-pressed:border-white">{t.accept}</button>
          <button type="button" aria-pressed={decision === "revise"} onClick={() => setDecision("revise")} className="min-h-12 rounded-lg border border-stone-500 p-3 text-left text-sm hover:bg-stone-800 aria-pressed:border-emerald-300">{t.revise}</button>
        </div>
        <div className="mt-3 text-sm leading-relaxed" aria-live="polite">{decision === "revise" ? <p className="text-emerald-200">{t.right}</p> : decision === "accept" ? <p className="text-amber-200">{t.wrong}</p> : null}</div>
      </>}
      <p className="mt-4 text-xs text-stone-400">{t.demo}</p>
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

  if (!isHydrated || isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="py-4 px-4 sm:px-8 border-b border-stone-200 bg-white flex flex-wrap gap-2 justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">CP</div>
          <span className="font-semibold text-lg tracking-tight">career/path</span>
        </div>
        <div className="flex gap-4">
          <Link href="/login">
            <Button variant="ghost">{locale === "en" ? "Sign in" : "Увійти"}</Button>
          </Link>
          <Link href="/register">
            <Button variant="primary">{locale === "en" ? "Register" : "Реєстрація"}</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center py-10 sm:py-16 px-4">
        <div className="grid w-full max-w-6xl gap-8 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-6">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-700">{locale === "en" ? "Python Backend · Open source · Alpha" : "Python Backend · Відкритий код · Alpha"}</p>
          <h1 className="text-4xl text-balance font-extrabold tracking-tight text-stone-900 sm:text-5xl">
            {t.title}
          </h1>
          <p className="text-lg text-stone-600 max-w-2xl">
            {t.intro}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-4">
            <Link href="/register">
              <Button size="lg" className="group">
                {locale === "en" ? "Start learning" : "Почати навчання"}
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            <a href="#review-demo" className="text-sm font-semibold text-indigo-700 hover:underline">{locale === "en" ? "Try a review" : "Спробувати рев’ю"}</a>
          </div>
        </div>
        <RetryReview />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mt-12">
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4 text-indigo-600">
              <Target className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">{locale === "en" ? "Clear roadmap" : "Чіткий план"}</h3>
            <p className="text-stone-600 text-sm">{locale === "en" ? "A structured Python Backend roadmap, from fundamentals to APIs, databases and architecture." : "Структурована дорожня карта Python Backend: від основ до API, баз даних та архітектури."}</p>
          </div>
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-600">
              <Code2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">{locale === "en" ? "Practice" : "Практика"}</h3>
            <p className="text-stone-600 text-sm">{locale === "en" ? "Practical tasks: understand requirements, read code, verify behavior and explain decisions." : "Практичні задачі: розумій вимоги, читай код, перевіряй поведінку та пояснюй рішення."}</p>
          </div>
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4 text-amber-600">
              <Brain className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">{locale === "en" ? "Spaced repetition" : "Інтервальне повторення"}</h3>
            <p className="text-stone-600 text-sm">{locale === "en" ? "Review helps verify what you can recall without hints." : "Повторення допомагає перевірити, що можеш відтворити знання без підказок."}</p>
          </div>
        </div>
      </main>
    </div>
  );
}
