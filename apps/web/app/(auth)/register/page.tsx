"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { Input } from "@/components/ui/Input";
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || registered || isAuthOffline()) return;
    setError("");
    
    if (password.length < 12) {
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
        <h2 id="welcome-title" className="text-2xl font-bold text-stone-900">
          {english ? "Make your first step" : "Зробіть перший крок"}
        </h2>
        <p className="text-sm text-stone-600">
          {english ? "Start with the current module, or explore the map if you already have experience. Learn to reason about, review and verify code, including code produced with AI."
            : "Почніть із поточного модуля або перегляньте карту, якщо вже маєте досвід. Вчіться розуміти, перевіряти та обґрунтовувати код, зокрема створений ШІ."}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Link replace href="/current" className="rounded-lg bg-indigo-700 px-4 py-3 text-center text-sm font-semibold text-white">
          {english ? "Start learning" : "Почати навчання"}
        </Link>
        <Link replace href="/roadmap" className="rounded-lg border border-stone-300 px-4 py-3 text-center text-sm font-semibold text-stone-800">
          {english ? "Explore the roadmap" : "Переглянути дорожню карту"}
        </Link>
        <Link replace href="/dashboard" className="px-4 py-2 text-center text-sm text-indigo-700 underline">
          {english ? "Go to dashboard" : "До панелі прогресу"}
        </Link>
      </div>
      <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
        <p>{english ? "AI setup is optional. You can read lessons and start practice now. Configure your own model only when you want AI assistance."
          : "Налаштування ШІ необов’язкове. Починайте читати уроки та практикуватися зараз. Налаштуйте власну модель, коли знадобиться допомога ШІ."}</p>
        <Link replace href="/settings" className="mt-2 inline-block font-semibold text-indigo-700 underline">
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
          <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
            {t("auth.register.signIn")}
          </Link>
        </p>
      </div>

      <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
        {offline && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{english ? "Your browser reports no connection. You can keep editing this form. Creating an account requires connectivity; retry manually when connected. Nothing is sent automatically." : "Браузер повідомляє про відсутність з’єднання. Можна редагувати форму. Створення облікового запису потребує зв’язку; повторіть вручну після відновлення. Нічого не надсилається автоматично."}</p>}
        <div className="space-y-4">
          <Input
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Input
            label={t("auth.password")}
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            helperText={t("auth.password.hint")}
          />
        </div>

        {error && (
          <div role="alert" className="text-sm text-rose-600 bg-rose-50 p-3 rounded-md border border-rose-200">
            {error}
          </div>
        )}

        <Button type="submit" className="w-full" isLoading={isLoading} disabled={offline || isLoading}>
          {t("auth.register.submit")}
        </Button>
      </form>
    </>
  );
}
