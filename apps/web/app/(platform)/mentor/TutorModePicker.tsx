"use client";

export type TutorMode = "mentor" | "socratic";

export function TutorModePicker({ value, onChange, english, disabled }: {
  value: TutorMode;
  onChange: (value: TutorMode) => void;
  english: boolean;
  disabled: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="space-y-1 border-b border-stone-100 pb-2">
      <legend className="text-xs font-semibold text-stone-600">{english ? "Tutor mode" : "Режим наставника"}</legend>
      <div className="flex flex-wrap gap-2">
        {(["mentor", "socratic"] as const).map(mode => (
          <button type="button" key={mode} aria-pressed={value === mode}
            onClick={() => onChange(mode)}
            className="rounded-lg border border-stone-200 px-3 py-2 text-xs text-stone-700 aria-pressed:border-indigo-500 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-900 disabled:opacity-50">
            {mode === "mentor" ? (english ? "Direct explanation" : "Пряме пояснення")
              : (english ? "Socratic practice" : "Сократівська практика")}
          </button>
        ))}
      </div>
      {value === "socratic" && <p className="text-xs text-stone-600">
        {english ? "Expect a question about your prediction or evidence, not a finished solution. The model may not follow this guidance; verify its response."
          : "Очікуйте запитання про прогноз або докази, а не готовий розв'язок. Модель може відхилитися від цієї настанови; перевіряйте відповідь."}
      </p>}
    </fieldset>
  );
}
