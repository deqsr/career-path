"use client";

import { useState } from "react";

import { api } from "@/lib/api";

type Props = {
  onClose: () => void;
  onAuthenticated: (email: string) => void;
};

export function AuthDialog({ onClose, onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      const response = mode === "login" ? await api.login(email, password) : await api.register(email, password);
      window.localStorage.setItem("career-path-auth-token", response.access_token);
      window.localStorage.setItem("career-path-auth-email", email.trim().toLowerCase());
      onAuthenticated(email.trim().toLowerCase());
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося завершити авторизацію.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section aria-labelledby="auth-title" aria-modal="true" className="modal auth-modal" role="dialog">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Ваш прогрес</p>
            <h2 id="auth-title">{mode === "login" ? "Увійти" : "Створити профіль"}</h2>
          </div>
          <button className="button small" onClick={onClose} type="button">Закрити</button>
        </div>
        <p>Профіль синхронізує ваш маршрут, квізи та нотатки між сесіями. Пароль має щонайменше 12 символів.</p>
        <label>
          Email
          <input autoComplete="email" onChange={(event) => setEmail(event.target.value)} type="email" value={email} />
        </label>
        <label style={{ marginTop: 12 }}>
          Пароль
          <input autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={12} onChange={(event) => setPassword(event.target.value)} type="password" value={password} />
        </label>
        {error ? <p className="status">{error}</p> : null}
        <div className="inline-actions">
          <button className="button primary" disabled={busy || email.trim().length < 3 || password.length < 12} onClick={() => void submit()} type="button">
            {busy ? "Перевіряю…" : mode === "login" ? "Увійти" : "Створити профіль"}
          </button>
          <button className="button" onClick={() => setMode(mode === "login" ? "register" : "login")} type="button">
            {mode === "login" ? "Я вперше тут" : "У мене вже є профіль"}
          </button>
        </div>
      </section>
    </div>
  );
}
