"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import type { RoadmapNode } from "@/lib/types";
import { resolveCourseAccess } from "./courseAccess";
import { resolveTaskProgress, summarizePractice, type CourseTaskProgress } from "./practiceNextStep";

type Bilingual = readonly [en: string, uk: string];
type CourseItem = { module: string; kind: "lesson" | "task"; id: string; label: Bilingual };
type Tool = { href: string; label: Bilingual };
type Stage = { id: string; title: Bilingual; outcome: Bilingual; tools: Tool[]; course: CourseItem[] };

const lesson = (module: string, id: string, label: Bilingual): CourseItem => ({ module, id, kind: "lesson", label });
const task = (module: string, id: string, label: Bilingual): CourseItem => ({ module, id, kind: "task", label });
const workbench = { href: "/ai-workbench", label: ["AI Workbench", "AI-майстерня"] } as const;
const review = { href: "/review-readiness", label: ["Review claim by claim", "Перевірка твердження за твердженням"] } as const;

const stages: Stage[] = [
  {
    id: "handoff", title: ["1. Define and delegate", "1. Визначте й делегуйте"],
    outcome: ["Produce a task brief with constraints, expected behavior and an evidence handoff.", "Складіть задачу з обмеженнями, очікуваною поведінкою та передачею доказів."],
    tools: [workbench, { href: "/agent-plan", label: ["Agent planning", "Планування роботи агентів"] }],
    course: [
      lesson("engineering-habits", "lesson-habits-3", ["Git foundations", "Основи Git"]),
      task("portfolio-job", "task-portfolio-1", ["Requirements brief", "Специфікація вимог"]),
    ],
  },
  {
    id: "verify", title: ["2. Verify independently", "2. Перевірте самостійно"],
    outcome: ["Check boundary cases and write a review decision that cites observed evidence rather than trusting a generated answer.", "Перевірте граничні випадки й обґрунтуйте рішення спостережуваними доказами, а не довірою до згенерованої відповіді."],
    tools: [review],
    course: [
      lesson("engineering-habits", "lesson-habits-5", ["Testing foundations", "Основи тестування"]),
      task("engineering-habits", "task-habits-5", ["First pytest checks", "Перші перевірки pytest"]),
      task("engineering-habits", "task-habits-6", ["Parameterized examples", "Параметризовані приклади"]),
      lesson("engineering-habits", "lesson-habits-8", ["Code review", "Рев’ю коду"]),
      task("engineering-habits", "task-habits-13", ["Review simulation", "Симуляція рев’ю"]),
    ],
  },
  {
    id: "choose", title: ["3. Review AI output and choose context", "3. Перевірте результат AI й оберіть контекст"],
    outcome: ["Review a candidate patch, compare two proposals against the same examples, and share only necessary context.", "Перевірте запропонований патч, порівняйте дві пропозиції на однакових прикладах і передавайте лише потрібний контекст."],
    tools: [workbench],
    course: [
      lesson("ai-backend", "lesson-ai-10", ["AI from requirement to verified patch", "AI: від вимоги до перевіреного патча"]),
      task("ai-backend", "task-ai-16", ["Review a proposed patch", "Рев’ю запропонованого патча"]),
      lesson("ai-backend", "lesson-ai-11", ["Model and context choice", "Вибір моделі й контексту"]),
      task("ai-backend", "task-ai-17", ["Compare two proposals", "Порівняння двох пропозицій"]),
      task("ai-backend", "task-ai-21", ["Minimal context manifest", "Маніфест мінімального контексту"]),
    ],
  },
  {
    id: "debug", title: ["4. Debug with evidence", "4. Налагоджуйте за доказами"],
    outcome: ["Reproduce a defect, separate hypotheses, and verify the smallest fix without trusting the model's explanation alone.", "Відтворіть дефект, розділіть гіпотези й перевірте мінімальне виправлення, а не лише пояснення моделі."],
    tools: [{ href: "/debugging-lab", label: ["Debugging Lab", "Лабораторія налагодження"] }],
    course: [
      lesson("ai-backend", "lesson-ai-12", ["From reproduction to evidence", "Від відтворення до доказу"]),
      task("ai-backend", "task-ai-18", ["Reproduce unexpected mutation", "Відтворення несподіваної мутації"]),
    ],
  },
  {
    id: "release", title: ["5. Decide whether to ship", "5. Вирішіть, чи готовий реліз"],
    outcome: ["Check candidate-specific receipts, compatibility, monitoring and rollback readiness. A practice result never authorizes a real release.", "Перевірте докази для конкретної версії, сумісність, моніторинг і готовність відкату. Навчальний результат не дозволяє реальний реліз."],
    tools: [review],
    course: [
      lesson("ai-backend", "lesson-ai-13", ["Release decisions and rollback", "Рішення про реліз і відкат"]),
      task("ai-backend", "task-ai-19", ["Release readiness scenario", "Сценарій готовності релізу"]),
      lesson("ai-backend", "lesson-ai-14", ["Old and new client compatibility", "Сумісність старих і нових клієнтів"]),
      task("ai-backend", "task-ai-20", ["Check two client contracts", "Перевірка двох контрактів клієнтів"]),
      lesson("delivery-security", "lesson-delivery-6", ["Monitoring and health checks", "Моніторинг і health checks"]),
      task("delivery-security", "task-delivery-8", ["Health check endpoints", "Health check endpoints"]),
    ],
  },
];

const pathTasks = stages.flatMap(stage => stage.course
  .filter(item => item.kind === "task")
  .map(item => ({ ...item, stageId: stage.id })));

export default function AiVerificationPath() {
  const { locale } = useTranslation();
  const english = locale === "en";
  const text = (value: Bilingual) => value[english ? 0 : 1];
  const t = (en: string, uk: string) => english ? en : uk;
  const sessionEpoch = useAuthStore(state => state.sessionEpoch);
  const [stageId, setStageId] = React.useState("");
  const [nodes, setNodes] = React.useState<RoadmapNode[] | null>(null);
  const [accessEpoch, setAccessEpoch] = React.useState(sessionEpoch);
  const [status, setStatus] = React.useState<"idle" | "loading" | "ready" | "error">("idle");
  const [offline, setOffline] = React.useState(false);
  const pending = React.useRef(false);
  const sequence = React.useRef(0);
  const stageHeading = React.useRef<HTMLHeadingElement>(null);
  const focusSelectedStage = React.useRef(false);

  // Remember only a public, allowlisted stage in the current history entry.
  // Access, progress, provider settings and learner work are never restored from the URL.
  React.useEffect(() => {
    const restoreStage = () => {
      const candidate = new URLSearchParams(window.location.search).get("stage");
      focusSelectedStage.current = false;
      setStageId(stages.find(stage => stage.id === candidate)?.id ?? "");
    };
    restoreStage();
    window.addEventListener("popstate", restoreStage);
    return () => window.removeEventListener("popstate", restoreStage);
  }, []);

  const revealStageHeading = React.useCallback(() => {
    stageHeading.current?.focus({ preventScroll: true });
    stageHeading.current?.scrollIntoView({ block: "start" });
  }, []);

  React.useEffect(() => {
    if (!focusSelectedStage.current) return;
    focusSelectedStage.current = false;
    revealStageHeading();
  }, [stageId, revealStageHeading]);

  function selectStage(id: string) {
    if (!stages.some(stage => stage.id === id)) return;
    const url = new URL(window.location.href);
    url.searchParams.set("stage", id);
    // One browser entry per page, not per stage; Back from a tool returns here.
    window.history.replaceState(null, "", url);
    if (stageId === id) revealStageHeading();
    else {
      focusSelectedStage.current = true;
      setStageId(id);
    }
  }

  React.useEffect(() => {
    setAccessEpoch(sessionEpoch);
    setNodes(null); setStatus("idle");
    const onOffline = () => {
      sequence.current += 1; pending.current = false;
      setNodes(null); setStatus("error"); setOffline(true);
    };
    const onOnline = () => setOffline(false);
    setOffline(navigator.onLine === false);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      sequence.current += 1; pending.current = false;
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [sessionEpoch]);

  async function checkAccess() {
    if (pending.current || offline || navigator.onLine === false || !isCurrentAuthSession(sessionEpoch)) return;
    pending.current = true;
    const ticket = ++sequence.current;
    const valid = () => ticket === sequence.current && isCurrentAuthSession(sessionEpoch) && navigator.onLine !== false;
    setNodes(null); setStatus("loading");
    try {
      const roadmap = await api.roadmap();
      if (valid()) {
        if (!Array.isArray(roadmap.nodes)) { setStatus("error"); return; }
        setNodes(roadmap.nodes); setStatus("ready");
      }
    } catch {
      if (valid()) setStatus("error");
    } finally {
      if (ticket === sequence.current) pending.current = false;
    }
  }

  if (!isCurrentAuthSession(sessionEpoch)) return null;
  const confirmed = status === "ready" && accessEpoch === sessionEpoch && !offline && nodes !== null;
  const selected = stages.find(stage => stage.id === stageId);
  const summary = summarizePractice(nodes, confirmed, pathTasks);
  const next = summary?.next;
  const nextStage = next && stages.find(stage => stage.id === next.item.stageId);
  const progressLabel = (progress: CourseTaskProgress) => progress === "in_progress"
    ? t("In progress", "У процесі") : progress === "not_started"
      ? t("Not started", "Не розпочато") : progress === "completed"
        ? t("Marked complete", "Позначено завершено") : t("Progress unknown", "Прогрес невідомий");

  return <section aria-labelledby="ai-verification-path-title" className="mx-auto w-full min-w-0 max-w-4xl space-y-6 pb-12">
    <header>
      <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">{t("Optional curated path", "Необов’язковий обраний маршрут")}</p>
      <h1 id="ai-verification-path-title" className="mt-2 text-3xl font-bold text-stone-900">{t("AI-assisted developer verification path", "Маршрут перевірки для розробника з AI")}</h1>
      <p className="mt-2 text-stone-700">{t("Direct AI work, check code and decide what evidence is sufficient. Select a stage yourself. This path reuses existing authored course material and local practice tools; it does not change the curriculum, unlock content, mark progress or certify mastery.", "Спрямовуйте роботу AI, перевіряйте код і визначайте достатність доказів. Оберіть етап самостійно. Маршрут використовує наявний авторський матеріал і локальні інструменти; не змінює курс, не відкриває матеріал, не позначає прогрес і не засвідчує засвоєння.")}</p>
      <Link href="/roadmap" className="mt-3 inline-flex min-h-11 items-center font-semibold text-indigo-700 underline">{t("Open full Python Backend roadmap", "Відкрити повну карту Python Backend")}</Link>
    </header>
    <section aria-labelledby="verification-next-practice" className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
      <h2 id="verification-next-practice" className="text-lg font-semibold text-stone-900">{t("Your next practical step", "Ваш наступний практичний крок")}</h2>
      <p className="text-sm text-stone-700">{t("Check your current course access and task status before choosing a stage. Started tasks take priority, then available tasks you have not started.", "Перевірте поточний доступ і статус задач перед вибором етапу. Спочатку вже розпочаті задачі, потім доступні нерозпочаті.")}</p>
      <button type="button" disabled={offline || status === "loading"} onClick={() => void checkAccess()} className="min-h-11 rounded-lg bg-indigo-700 px-3 text-sm font-semibold text-white disabled:opacity-50">{confirmed ? t("Refresh course access", "Оновити доступ до курсу") : t("Check course access", "Перевірити доступ до курсу")}</button>
      <p role="status" className="text-xs text-stone-600">{offline ? t("Offline; course access unconfirmed. Reconnect and check manually.", "Немає з’єднання; доступ не підтверджено. Підключіться та перевірте вручну.") : status === "loading" ? t("Checking current curriculum…", "Перевіряємо поточний курс…") : status === "error" ? t("Could not confirm access. No lesson or task link is enabled.", "Доступ не підтверджено. Посилання на уроки й задачі не активовано.") : confirmed ? t("Current roadmap access confirmed.", "Доступ за поточною картою підтверджено.") : t("Access is unknown until you check.", "Доступ невідомий до перевірки.")}</p>
      {summary && (
        <div className="space-y-3 border-t border-indigo-200 pt-3">
          <p className="text-sm font-medium text-stone-900">{t(`Confirmed accessible practice tasks: ${summary.available}`, `Підтверджено доступних практичних задач: ${summary.available}`)}</p>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(["in_progress", "not_started", "completed", "unknown"] as const).map(progress => (
              <div key={progress} className="rounded-lg border border-indigo-100 bg-white p-2 text-xs text-stone-700">
                <dt>{progressLabel(progress)}</dt><dd className="mt-1 text-xl font-bold text-stone-900">{summary.counts[progress]}</dd>
              </div>
            ))}
          </dl>
          {summary.unavailable > 0 && <p className="text-xs text-stone-600">{t(`Access not confirmed for ${summary.unavailable} other curated tasks.`, `Доступ не підтверджено для ${summary.unavailable} інших задач маршруту.`)}</p>}
          <p className="text-xs text-stone-600">{t("These are course task statuses from your checked roadmap, not verified evidence, test results or mastery.", "Це статуси задач із перевіреної карти курсу, а не підтверджені докази, результати тестів чи майстерність.")}</p>
          {next ? <div className="rounded-lg border border-indigo-200 bg-white p-3 space-y-2">
            <p className="text-xs font-bold text-indigo-700">
              {next.kind === "prerequisite" ? t("Check a linked prerequisite", "Перевірте пов’язану передумову")
                : next.progress === "in_progress" ? t("Resume started practice", "Продовжіть розпочату практику")
                  : next.progress === "not_started" ? t("Start an available task", "Почніть доступну задачу")
                    : t("Check an available task", "Перевірте доступну задачу")}
            </p>
            <p className="font-semibold break-words text-stone-900">{text(next.item.label)}</p>
            {nextStage && <p className="text-xs text-stone-600">{text(nextStage.title)}</p>}
            <p className="text-xs break-words text-stone-700">{next.kind === "prerequisite"
              ? t("The task is still locked. This linked lesson is available; check its requirements before trying the task.", "Задача ще закрита. Пов’язаний урок доступний; перевірте його вимоги перед задачею.")
              : next.progress === "unknown"
                ? t("The task is accessible, but its progress was not supplied.", "Задача доступна, але її прогрес не надано.")
                : next.title}</p>
            {next.kind === "prerequisite" && <p className="text-sm break-words text-stone-700">{next.title}</p>}
            <div className="flex flex-wrap gap-2">
              <Link href={next.href} className="inline-flex min-h-11 items-center rounded-lg bg-indigo-700 px-3 font-semibold text-white text-sm">
                {next.kind === "prerequisite" ? t("Open prerequisite lesson", "Відкрити потрібний урок") : t("Open suggested task", "Відкрити запропоновану задачу")} →
              </Link>
              {nextStage && <button type="button" onClick={() => selectStage(nextStage.id)} className="min-h-11 rounded-lg border border-indigo-200 px-3 text-sm font-semibold text-indigo-700">
                {t("View this stage", "Переглянути цей етап")}
              </button>}
            </div>
          </div> : <p className="rounded-lg bg-white p-3 text-sm text-stone-700">
            {t("No unfinished accessible task or linked available prerequisite was found in this check. Review your full roadmap for prerequisites, revisit a finished task, or choose a stage to use its local tools.", "Під час перевірки не знайдено незавершеної доступної задачі чи доступного пов’язаного уроку. Перевірте передумови на повній карті, повторіть завершену задачу або оберіть етап із локальними інструментами.")}{" "}
            <Link href="/roadmap" className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline">{t("Open roadmap", "Відкрити карту")}</Link>
          </p>}
        </div>
      )}
    </section>
    <section className="rounded-xl border border-stone-200 p-4">
      <h2 className="font-semibold">{t("Choose a stage", "Оберіть етап")}</h2>
      <p className="mt-1 text-xs text-stone-600">{t("Your selected stage stays in the page address, so Back from a local tool returns to it. Course access and progress are not saved in the address.", "Обраний етап залишається в адресі сторінки, тож повернення з локального інструмента відкриє його знову. Доступ до курсу та прогрес в адресі не зберігаються.")}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {stages.map(stage => <button type="button" key={stage.id} aria-pressed={stageId === stage.id} onClick={() => selectStage(stage.id)}
          className={`min-h-11 rounded-lg border p-3 text-left text-sm font-medium ${stageId === stage.id ? "border-indigo-700 bg-indigo-50" : "border-stone-200"}`}>
          {text(stage.title)}
        </button>)}
      </div>
    </section>
    {selected ? <section className="space-y-4 rounded-xl border border-stone-200 p-4">
      <h2 ref={stageHeading} tabIndex={-1} className="scroll-mt-24 text-xl font-semibold focus-visible:outline-2 focus-visible:outline-indigo-600">{text(selected.title)}</h2>
      <p className="text-sm text-stone-700">{text(selected.outcome)}</p>
      {selected.tools.length > 0 && <div className="space-y-2">
        <h3 className="font-semibold">{t("Start now: local tools", "Почніть зараз: локальні інструменти")}</h3>
        <p className="text-xs text-stone-600">{t("No model connection needed. These are practice tools, not completed lessons or verified scores.", "Підключення моделі не потрібне. Це інструменти практики, а не завершені уроки чи підтверджені бали.")}</p>
        <div className="flex flex-wrap gap-2">{selected.tools.map(tool => <Link key={tool.href} href={tool.href} className="inline-flex min-h-11 items-center rounded-lg border border-indigo-200 px-3 text-sm font-semibold text-indigo-700">{text(tool.label)} →</Link>)}</div>
      </div>}
      <div className="space-y-2">
        <h3 className="font-semibold">{t("Existing authored curriculum", "Наявний авторський курс")}</h3>
        <p className="text-xs text-stone-600">{t("Some modules may be locked. Check access against your current roadmap; source titles stay in their authored language.", "Деякі модулі можуть бути закритими. Перевірте доступ за поточною картою; назви джерел залишаються мовою автора.")}</p>
        {!confirmed && <p className="text-xs text-stone-600">{t("Use the course access check above before opening curriculum links.", "Скористайтеся перевіркою доступу вище, перш ніж відкривати посилання курсу.")}</p>}
        <ol className="space-y-2">{selected.course.map(item => {
          const access = resolveCourseAccess(nodes, confirmed, item);
          const progress = item.kind === "task" && access.status === "available"
            ? resolveTaskProgress(nodes, confirmed, item) : null;
          return <li key={item.id} className="rounded-lg border border-stone-200 p-3 text-sm">
            <p className="font-medium break-words">{text(item.label)}</p>
            {access.status === "available" ? <><p className="text-xs text-stone-600 break-words">{access.title}</p>
              {progress && <p className="text-xs text-stone-700">{t("Course progress:", "Прогрес курсу:")} <span className="font-semibold">{progressLabel(progress)}</span></p>}
              <Link href={access.href} className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline">{item.kind === "lesson" ? t("Open lesson", "Відкрити урок") : t("Open task", "Відкрити задачу")}</Link></> :
              <><p className="text-xs text-stone-600">{access.status === "unknown" ? t("Access unknown", "Доступ невідомий") : access.status === "module_locked" ? t("Locked: complete the existing module prerequisites first", "Закрито: спочатку виконайте передумови модуля") : access.status === "task_locked" ? t("Task locked: complete its prerequisite lesson first", "Задача закрита: спочатку завершіть потрібний урок") : access.status === "task_unknown" ? t("Task access not confirmed by this roadmap response", "Доступ до задачі не підтверджено відповіддю карти") : t("Not found in current curriculum", "Не знайдено в поточному курсі")}</p>
              {(access.status === "task_locked" || access.status === "task_unknown") && <Link href={access.href} className="inline-flex min-h-11 items-center font-semibold text-indigo-700 underline">{t("Open module to check prerequisites", "Відкрити модуль і перевірити передумови")}</Link>}</>}
          </li>;
        })}</ol>
      </div>
    </section> : <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600">{t("Choose any stage to see its immediate tools and the existing authored path. Nothing is started automatically.", "Оберіть будь-який етап, щоб побачити локальні інструменти й авторський маршрут. Нічого не починається автоматично.")}</p>}
  </section>;
}
