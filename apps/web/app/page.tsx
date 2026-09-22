"use client";

import { useEffect, useState } from "react";

import { Diagnostic } from "@/components/Diagnostic";
import { AuthDialog } from "@/components/AuthDialog";
import { MentorPanel } from "@/components/MentorPanel";
import { NotesPanel } from "@/components/NotesPanel";
import { QuizDialog } from "@/components/QuizDialog";
import { Roadmap } from "@/components/Roadmap";
import { api } from "@/lib/api";
import type { DailyPlan, Dashboard, RoadmapNode, TaskStatus } from "@/lib/types";

export default function HomePage() {
  const [nodes, setNodes] = useState<RoadmapNode[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [error, setError] = useState("");
  const [showDiagnostic, setShowDiagnostic] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [sessionEmail, setSessionEmail] = useState("");
  const [quizNode, setQuizNode] = useState<RoadmapNode | null>(null);

  async function load() {
    try {
      const [roadmap, summary, dailyPlan] = await Promise.all([api.roadmap(), api.dashboard(), api.dailyPlan()]);
      setNodes(roadmap.nodes); setDashboard(summary); setPlan(dailyPlan); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не вдалося підключитися до API."); }
  }

  useEffect(() => {
    const loadTimer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(loadTimer);
  }, []);

  useEffect(() => {
    const sessionTimer = window.setTimeout(() => {
      setSessionEmail(window.localStorage.getItem("career-path-auth-email") ?? "");
    }, 0);
    return () => window.clearTimeout(sessionTimer);
  }, []);

  async function updateTask(taskId: string, status: TaskStatus) {
    await api.updateTask(taskId, status);
    await load();
  }

  function signOut() {
    window.localStorage.removeItem("career-path-auth-token");
    window.localStorage.removeItem("career-path-auth-email");
    setSessionEmail("");
    void load();
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">career<span>/</span>path</div>
        <div className="topbar-actions">
          <a className="button" href="#notes">Нотатки</a>
          <a className="button" href="#mentor">Наставник</a>
          {sessionEmail ? <button className="button" onClick={signOut} type="button">Вийти · {sessionEmail}</button> : <button className="button" onClick={() => setShowAuth(true)} type="button">Увійти</button>}
          <button className="button primary" type="button" onClick={() => setShowDiagnostic(true)}>Оцінити старт</button>
        </div>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">Python backend · реальна готовність, не стрик</p>
          <h1>Навчайся так, щоб <em>пояснити</em>, написати й показати.</h1>
          <p className="lead">Маршрут для людини, яка вже щось пробувала, але хоче чесно зрозуміти свій рівень, закрити прогалини та зібрати портфоліо до першої роботи.</p>
        </div>
        <aside className="signal-card">
          <span>1 → 3</span>
          <strong>артефакти</strong>
          <p>Кожен великий етап закінчується тим, що можна перевірити: кодом, тестом, поясненням або деплоєм.</p>
        </aside>
      </section>

      {error ? <p className="status" style={{ marginTop: 20 }}>{error === "Failed to fetch" ? "Не вдалося дістатися API. Переконайтеся, що `docker compose up --build` завершився без помилок." : error}</p> : null}
      <section className="dashboard-grid" aria-label="Ваш прогрес">
        <article className="metric"><span>Практик завершено</span><strong>{dashboard ? `${dashboard.completed_tasks}/${dashboard.total_tasks}` : "—"}</strong></article>
        <article className="metric"><span>Готовність за артефактами</span><strong>{dashboard ? `${dashboard.readiness_percent}%` : "—"}</strong></article>
        <article className="metric copy"><span>Квізи: остання спроба</span><strong>{dashboard?.quiz_average_percent == null ? "ще не складено" : `${dashboard.quiz_average_percent}%`}</strong></article>
        <article className="metric"><span>Повторити сьогодні</span><strong>{dashboard?.reviews_due ?? "—"}</strong></article>
        <article className="metric action"><span>Один наступний крок</span><strong>{dashboard?.next_action ?? "Завантажую маршрут…"}</strong></article>
      </section>

      <section>
        <div className="section-heading"><div><p className="eyebrow">Сьогодні</p><h2>Коротка сесія з віддачею</h2></div><p>{plan?.why}</p></div>
        <div className="today">
          <div><h3>{plan ? `${plan.recommended_minutes} хвилин` : "—"}</h3><p>План адаптується до завершених задач та карток, які пора повернути з пам&apos;яті.</p></div>
          <div className="today-list">
            {plan?.reviews.map((review) => <div className="today-item" key={review}><span className="time">15 хв</span><span>Повторення: {review}</span></div>)}
            {plan?.next_tasks.map((task) => <div className="today-item" key={task.id}><span className="time">{task.minutes} хв</span><span>{task.title}</span></div>)}
          </div>
        </div>
      </section>

      <section id="roadmap">
        <div className="section-heading"><div><p className="eyebrow">Зміст курсу</p><h2>Дорожня карта, що реагує на практику</h2></div><p>Наступний критичний блок відкривається після практичних доказів, але повторення доступне завжди.</p></div>
        <Roadmap nodes={nodes} onOpenQuiz={setQuizNode} onUpdateTask={updateTask} />
      </section>
      <MentorPanel />
      <NotesPanel />
      <footer className="footer">Career Path не гарантує офер. Він допомагає перетворити навчання на регулярну практику, видимі проєкти й усвідомлену підготовку до співбесід.</footer>
      {showDiagnostic && <Diagnostic onClose={() => setShowDiagnostic(false)} />}
      {showAuth && <AuthDialog onAuthenticated={(email) => { setSessionEmail(email); void load(); }} onClose={() => setShowAuth(false)} />}
      {quizNode && <QuizDialog nodeId={quizNode.id} nodeTitle={quizNode.title} onClose={() => setQuizNode(null)} onSubmitted={() => void load()} />}
    </main>
  );
}
