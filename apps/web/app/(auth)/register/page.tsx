"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { CredentialFields } from "../CredentialFields";
import { Button } from "@/components/ui/Button";
import { isAuthOffline, useAuthOffline } from "../connection";
import { useTranslation } from "@/lib/i18n";

export default function RegisterPage() {
  const { t, locale } = useTranslation();
  const english = locale === "en";
  const offline = useAuthOffline();
  const setAuth = useAuthStore((s) => s.setAuth);
  
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [registered, setRegistered] = React.useState(false);
  const submitting = React.useRef(false);
  const [passwordInvalid, setPasswordInvalid] = React.useState(false);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const welcomeRef = React.useRef<HTMLHeadingElement>(null);
  const errorId = React.useId();
  React.useEffect(() => {
    if (passwordInvalid) passwordRef.current?.focus();
    else if (error) errorRef.current?.focus();
  }, [error, passwordInvalid]);
  React.useEffect(() => { if (registered) welcomeRef.current?.focus(); }, [registered]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || registered || isAuthOffline()) return;
    setError("");
    setPasswordInvalid(false);
    
    if (password.length < 12) {
      setPasswordInvalid(true);
      passwordRef.current?.focus();
      setError(t("auth.password.tooShort"));
      return;
    }

    submitting.current = true;
    setIsLoading(true);

    try {
      const { access_token } = await api.register(email, password);
      setAuth(access_token, email);
      setPassword("");
      setRegistered(true);
    } catch (err: unknown) {
      setError(isAuthOffline() ? (english ? "Registration was not confirmed. The server may have received it. Reconnect and try signing in before retrying registration." : "Реєстрацію не підтверджено. Сервер міг отримати запит. Відновіть з’єднання й спробуйте увійти перед повторною реєстрацією.") : err instanceof Error ? err.message : t("auth.register.error"));
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  if (registered) return (
    <section className="space-y-5" aria-labelledby="welcome-title">
      <div className="space-y-2" role="status">
        <p className="text-sm font-semibold text-emerald-700">
          {english ? "Account created" : "Обліковий запис створено"}
        </p>
        <h2 id="welcome-title" ref={welcomeRef} tabIndex={-1} className="focus-visible:ring-2 focus-visible:ring-indigo-500 text-2xl font-bold text-stone-900">
          {english ? "Make your first step" : "Зробіть перший крок"}
        </h2>
        <p className="text-sm text-stone-600">
          {english ? "Start with the current module, or explore the map if you already have experience. Learn to reason about, review and verify code, including code produced with AI."
            : "Почніть із поточного модуля або перегляньте карту, якщо вже маєте досвід. Вчіться розуміти, перевіряти та обґрунтовувати код, зокрема створений ШІ."}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Link replace href="/current" className="min-h-11 rounded-lg bg-indigo-700 px-4 py-3 text-center focus-visible:ring-2 focus-visible:ring-indigo-500 text-sm font-semibold text-white">
          {english ? "Start learning" : "Почати навчання"}
        </Link>
        <Link replace href="/roadmap" className="min-h-11 rounded-lg border border-stone-300 px-4 py-3 text-center focus-visible:ring-2 focus-visible:ring-indigo-500 text-sm font-semibold text-stone-800">
          {english ? "Explore the roadmap" : "Переглянути дорожню карту"}
        </Link>
        <Link replace href="/change-impact" className="min-h-11 rounded-lg border border-indigo-300 px-4 py-3 text-center focus-visible:ring-2 focus-visible:ring-indigo-500 text-sm font-semibold text-indigo-800">
          {english ? "Practise reviewing an AI change (no model needed)" : "Практикувати огляд змін AI (модель не потрібна)"}
        </Link>
        <Link replace href="/dashboard" className="min-h-11 px-4 py-2 text-center text-sm text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">
          {english ? "Go to dashboard" : "До панелі прогресу"}
        </Link>
      </div>
      <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
        <p>{english ? "AI setup is optional. You can read lessons and start practice now. Configure your own model only when you want AI assistance."
          : "Налаштування ШІ необов’язкове. Починайте читати уроки та практикуватися зараз. Налаштуйте власну модель, коли знадобиться допомога ШІ."}</p>
        <Link replace href="/settings" className="mt-2 inline-flex min-h-11 items-center font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">
          {english ? "Configure AI later or now" : "Налаштувати ШІ"}
        </Link>
      </div>
    </section>
  );

  return (
    <>
      <div className="text-center">
        <h2 className="text-2xl font-bold tracking-tight text-stone-900">{t("auth.register.title")}</h2>
        <p className="mt-2 text-sm text-stone-600">
          {t("auth.register.haveAccount")}{" "}
          <Link href="/login" className="inline-flex min-h-11 items-center font-medium text-indigo-700 hover:underline focus-visible:ring-2 focus-visible:ring-indigo-500">
            {t("auth.register.signIn")}
          </Link>
        </p>
      </div>

      <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
        {offline && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{english ? "Your browser reports no connection. You can keep editing this form. Creating an account requires connectivity; retry manually when connected. Nothing is sent automatically." : "Браузер повідомляє про відсутність з’єднання. Можна редагувати форму. Створення облікового запису потребує зв’язку; повторіть вручну після відновлення. Нічого не надсилається автоматично."}</p>}
        <CredentialFields email={email} password={password} onEmailChange={setEmail}
          onPasswordChange={value => { setPassword(value); if (passwordInvalid) { setPasswordInvalid(false); setError(""); } }}
          passwordLabel={t("auth.password")} passwordHint={t("auth.password.hint")} mode="register" english={english}
          busy={isLoading} passwordInvalid={passwordInvalid} passwordRef={passwordRef} errorId={error ? errorId : undefined} />

        {error && (
          <div id={errorId} ref={errorRef} tabIndex={-1} role="alert" className="break-words text-sm text-rose-800 bg-rose-50 p-3 rounded-md border border-rose-200 focus-visible:ring-2 focus-visible:ring-rose-500">
            {error}
          </div>
        )}

        <Button type="submit" className="min-h-11 w-full h-auto whitespace-normal py-2" isLoading={isLoading} disabled={offline || isLoading}>
          {t("auth.register.submit")}
        </Button>
      </form>
    </>
  );
}
