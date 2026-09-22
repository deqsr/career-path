"use client";

import { useState } from "react";

import { api } from "@/lib/api";

type Settings = { apiBaseUrl: string; model: string; apiKey: string; fallbacks: string };

const initialSettings: Settings = {
  apiBaseUrl: "http://host.docker.internal:20128/v1",
  model: "auto/claude-opus",
  apiKey: "",
  fallbacks: "",
};

export function MentorPanel() {
  const [settings, setSettings] = useState<Settings>(() => {
    if (typeof window === "undefined") return initialSettings;
    const stored = window.localStorage.getItem("career-path-mentor-settings");
    try { return stored ? { ...initialSettings, ...JSON.parse(stored) as Partial<Settings> } : initialSettings; } catch { return initialSettings; }
  });
  const [message, setMessage] = useState("Поясни, як перевірити складність мого алгоритму, але не давай готове рішення.");
  const [code, setCode] = useState("def first_unique(text: str) -> str | None:\n    return None\n");
  const [answer, setAnswer] = useState("");
  const [codeResult, setCodeResult] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function updateSetting(key: keyof Settings, value: string) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    window.localStorage.setItem("career-path-mentor-settings", JSON.stringify(next));
  }

  async function ask() {
    setError("");
    setBusy(true);
    try {
      const result = await api.mentor({
        message,
        code,
        api_base_url: settings.apiBaseUrl,
        model: settings.model,
        api_key: settings.apiKey,
        fallback_models: settings.fallbacks.split(",").map((item) => item.trim()).filter(Boolean),
      });
      setAnswer(`${result.content}\n\n— відповідь через ${result.model}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Наставник не відповів.");
    } finally { setBusy(false); }
  }

  async function runCode() {
    setError("");
    try {
      const result = await api.runCode(code);
      setCodeResult(`${result.status}\n${result.stdout}${result.stderr ? `\n${result.stderr}` : ""}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося запустити код.");
    }
  }

  async function reindex() {
    setError("");
    try {
      const result = await api.reindex();
      setCodeResult(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося індексувати контекст.");
    }
  }

  return (
    <section className="mentor-layout" id="mentor">
      <div className="panel">
        <p className="eyebrow">AI-наставник</p>
        <h2>Підказка, а не автопілот</h2>
        <p>Ключ залишається лише у вашому браузері. Наставник спочатку дає наступний крок, а не повний розв&apos;язок.</p>
        <div className="settings-grid">
          <label className="full">OpenAI-compatible base URL
            <input value={settings.apiBaseUrl} onChange={(event) => updateSetting("apiBaseUrl", event.target.value)} />
          </label>
          <label>Модель
            <input value={settings.model} onChange={(event) => updateSetting("model", event.target.value)} />
          </label>
          <label>Fallback моделі через кому
            <input placeholder="deepseek-chat, ..." value={settings.fallbacks} onChange={(event) => updateSetting("fallbacks", event.target.value)} />
          </label>
          <label className="full">API key
            <input autoComplete="off" placeholder="Зберігається лише локально" type="password" value={settings.apiKey} onChange={(event) => updateSetting("apiKey", event.target.value)} />
          </label>
        </div>
        <p className="hint">У Docker використовуйте `host.docker.internal`, у запуску без Docker — `localhost`.</p>
      </div>
      <div className="panel">
        <label>Ваше питання
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <label style={{ marginTop: 10 }}>Код для розбору або запуску
          <textarea value={code} onChange={(event) => setCode(event.target.value)} />
        </label>
        <div className="inline-actions">
          <button className="button primary" disabled={busy || !settings.apiKey} type="button" onClick={() => void ask()}>{busy ? "Думаю…" : "Запитати наставника"}</button>
          <button className="button" type="button" onClick={() => void runCode()}>Запустити безпечно</button>
          <button className="button" type="button" onClick={() => void reindex()}>Індексувати контекст</button>
        </div>
        {error && <p className="status">{error}</p>}
        {answer && <pre className="chat-result">{answer}</pre>}
        {codeResult && <pre className="code-result">{codeResult}</pre>}
      </div>
    </section>
  );
}
