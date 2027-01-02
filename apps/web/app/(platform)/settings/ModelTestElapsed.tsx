export function ModelTestElapsed({ elapsed, english }: { elapsed: unknown; english: boolean }) {
  const valid = typeof elapsed === "number" && Number.isSafeInteger(elapsed) && elapsed >= 0;
  const duration = valid
    ? elapsed === 0 ? "<1" : elapsed.toLocaleString(english ? "en-US" : "uk-UA")
    : null;
  return <p className="mt-2 text-xs text-stone-600">
    <strong>{english ? "Measured server time:" : "Виміряний час на сервері:"}</strong>{" "}
    {duration === null ? (english ? "Unavailable" : "Недоступно") : <>{duration} {english ? "ms" : "мс"}</>}
    {duration !== null && <span className="block">{english
      ? "Includes server handling, provider wait and any same-model retry. Not inference speed or a future latency estimate."
      : "Включає обробку на сервері, очікування провайдера й можливий повтор запиту до тієї самої моделі. Це не швидкість генерації та не прогноз майбутньої затримки."}</span>}
  </p>;
}
