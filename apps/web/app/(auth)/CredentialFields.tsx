"use client";

import * as React from "react";
import styles from "../publicEditorial.module.css";

type Props = {
  email: string;
  password: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  passwordLabel: string;
  english: boolean;
  mode: "login" | "register";
  passwordHint?: string;
  passwordInvalid?: boolean;
  passwordRef?: React.Ref<HTMLInputElement>;
  errorId?: string;
  busy: boolean;
  ready: boolean;
};

export function CredentialFields({
  email, password, onEmailChange, onPasswordChange, passwordLabel, english, mode,
  passwordHint, passwordInvalid, passwordRef, errorId, busy, ready,
}: Props) {
  const emailId = React.useId();
  const passwordId = React.useId();
  const hintId = React.useId();
  const [visible, setVisible] = React.useState(false);
  // Never leave a previous reveal active during an authentication request.
  React.useEffect(() => { if (busy) setVisible(false); }, [busy]);
  const describedBy = [passwordHint ? hintId : undefined, errorId].filter(Boolean).join(" ") || undefined;
  const inputClass = `min-h-12 w-full min-w-0 px-3.5 py-2.5 text-base ${styles.field}`;
  // Credentials are read from React state only. Keep inputs unnamed so a native
  // form submission cannot serialize them, even if a handler is unavailable.
  return <div className="min-w-0 space-y-4">
    <div className="space-y-2">
      <label htmlFor={emailId} className="block text-sm font-medium text-text-primary">Email</label>
      <input id={emailId} type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
        disabled={!ready} required value={email} onChange={event => onEmailChange(event.target.value)} placeholder="you@example.com" className={inputClass} aria-describedby={passwordInvalid ? undefined : errorId} />
    </div>
    <div className="space-y-2">
      <label htmlFor={passwordId} className="block text-sm font-medium text-text-primary">{passwordLabel}</label>
      <div className="relative min-w-0">
        <input ref={passwordRef} id={passwordId} type={visible && !busy ? "text" : "password"} autoComplete={mode === "register" ? "new-password" : "current-password"}
          autoCapitalize="none" spellCheck={false} disabled={!ready} required value={password} onChange={event => onPasswordChange(event.target.value)}
          aria-invalid={passwordInvalid || undefined} aria-describedby={describedBy} className={`${inputClass} pr-[8.5rem]`} />
        <button type="button" aria-controls={passwordId} disabled={!ready || busy} onClick={() => setVisible(previous => !previous)}
          className={`absolute inset-y-0.5 right-1 flex min-h-11 items-center justify-center rounded-sm px-2 text-xs font-medium disabled:opacity-50 ${styles.link}`}>
          {visible && !busy ? (english ? "Hide password" : "Приховати пароль") : (english ? "Show password" : "Показати пароль")}
        </button>
      </div>
      {passwordHint && <p id={hintId} className="text-xs text-text-secondary">{passwordHint}</p>}
    </div>
  </div>;
}
