"use client";

type Home = {
  due_count: number;
  new_count: number;
  next_due_at: string | null;
  active_session_id: string | null;
  active_practice_session_id: string | null;
  recent_completed_session_id: string | null;
  coverage_limitations: string;
  completed_lesson_count: number;
  uncovered_completed_lessons: number;
};

export function SessionStart({ home, busy, onStart, onResume, onPractice, onResumePractice, onHistory }: {
  home: Home; busy: boolean; onStart: (seconds: 600 | 900) => void; onResume: () => void;
  onPractice: () => void; onResumePractice: () => void; onHistory: () => void;
}) {
  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
      <div>
        <p className="text-sm font-semibold text-indigo-700">Повторення на сьогодні</p>
        <h1 className="mt-2 text-3xl font-bold text-stone-900">Згадайте вивчене на конкретних прикладах</h1>
        <p className="mt-3 text-stone-600">{home.due_count} цілей до повторення · {home.new_count} нових у вивчених уроках.</p>
      </div>
      <div className="border-t border-stone-200 pt-5">
        <p className="mb-3 text-sm text-stone-600">Окремо потренуйте вивчене на іншому прикладі. Рання практика не переносить дату повторення і не дає XP.</p>
        <button type="button" disabled={busy} onClick={home.active_practice_session_id ? onResumePractice : onPractice}
          className="rounded-xl border border-indigo-300 px-5 py-2.5 font-semibold text-indigo-800 disabled:opacity-50">
          {home.active_practice_session_id ? "Продовжити практику" : "Вільна практика"}
        </button>
      </div>
      <div className="flex flex-wrap gap-3">
        {home.active_session_id ? (
          <button type="button" onClick={onResume} disabled={busy}
            className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50">
            Продовжити сесію
          </button>
        ) : (
          <>
            <button type="button" onClick={() => onStart(600)} disabled={busy || home.due_count + home.new_count === 0}
              className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50">
              Почати · 10 хв
            </button>
            <button type="button" onClick={() => onStart(900)} disabled={busy || home.due_count + home.new_count === 0}
              className="rounded-xl border border-stone-300 px-5 py-3 font-semibold text-stone-800 disabled:opacity-50">
              Почати · 15 хв
            </button>
          </>
        )}
      </div>
      {home.recent_completed_session_id && <button type="button" disabled={busy} onClick={onHistory}
        className="text-sm font-semibold text-indigo-700 underline disabled:opacity-50">Переглянути останню сесію та оцінки</button>}
      {home.due_count + home.new_count === 0 && (
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
          {home.completed_lesson_count === 0 ? "Завершіть перший урок, щоб відкрити повторення." :
            home.uncovered_completed_lessons > 0 ? "Матеріали повторення для цієї теми готуються." :
              "Сьогодні немає доступних завдань. Поверніться, коли настане наступний термін."}
          {home.next_due_at && ` Наступний термін: ${new Date(home.next_due_at).toLocaleString("uk-UA")}.`}
        </p>
      )}
      <p className="text-xs text-stone-500">{home.coverage_limitations}</p>
    </section>
  );
}
