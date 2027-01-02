"use client";

import * as React from "react";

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
};

export function CredentialFields({
  email, password, onEmailChange, onPasswordChange, passwordLabel, english, mode,
  passwordHint, passwordInvalid, passwordRef, errorId, busy,
}: Props) {
  const emailId = React.useId();
  const passwordId = React.useId();
  const hintId = React.useId();
  const [visible, setVisible] = React.useState(false);
  // Never leave a previous reveal active during an authentication request.
  React.useEffect(() => { if (busy) setVisible(false); }, [busy]);
  const describedBy = [passwordHint ? hintId : undefined, errorId].filter(Boolean).join(" ") || undefined;
  const inputClass = "min-h-11 w-full min-w-0 rounded-md border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-indigo-500";
  return <div className="min-w-0 space-y-4">
    <div className="space-y-1.5">
      <label htmlFor={emailId} className="block text-sm font-medium text-stone-700">Email</label>
      <input id={emailId} name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
        required value={email} onChange={event => onEmailChange(event.target.value)} placeholder="you@example.com" className={inputClass} aria-describedby={passwordInvalid ? undefined : errorId} />
    </div>
    <div className="space-y-1.5">
      <label htmlFor={passwordId} className="block text-sm font-medium text-stone-700">{passwordLabel}</label>
      <input ref={passwordRef} id={passwordId} name="password" type={visible && !busy ? "text" : "password"} autoComplete={mode === "register" ? "new-password" : "current-password"}
        autoCapitalize="none" spellCheck={false} required value={password} onChange={event => onPasswordChange(event.target.value)}
        aria-invalid={passwordInvalid || undefined} aria-describedby={describedBy} className={inputClass + (passwordInvalid ? " border-rose-500" : "")} />
      <button type="button" aria-controls={passwordId} disabled={busy} onClick={() => setVisible(previous => !previous)}
        className="min-h-11 max-w-full rounded-md px-2 text-left text-sm font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
        {visible && !busy ? (english ? "Hide password" : "Приховати пароль") : (english ? "Show password" : "Показати пароль")}
      </button>
      {passwordHint && <p id={hintId} className="text-xs text-stone-600">{passwordHint}</p>}
    </div>
  </div>;
}
