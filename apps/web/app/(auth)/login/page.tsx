"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { isAuthOffline, useAuthOffline } from "../connection";
import { useTranslation } from "@/lib/i18n";

export default function LoginPage() {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const english = locale === "en";
  const offline = useAuthOffline();
  const setAuth = useAuthStore((s) => s.setAuth);
  
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const submitting = React.useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAuthOffline() || submitting.current) return;
    submitting.current = true;
    setError("");
    setIsLoading(true);

    try {
      const { access_token } = await api.login(email, password);
      setAuth(access_token, email);
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(isAuthOffline() ? (english ? "Sign-in was not confirmed. Reconnect and retry manually." : "Вхід не підтверджено. Відновіть з’єднання й повторіть вручну.") : err instanceof Error ? err.message : t("auth.login.error"));
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setAuth("demo-access-token", "demo@careerpath.local");
    router.push("/dashboard");
  };

  const handleRestoreSession = async () => {
    if (isAuthOffline() || submitting.current) return;
    submitting.current = true;
    setError("");
    setIsLoading(true);
    try {
      const { access_token } = await api.restoreDevSession();
      setAuth(access_token, "local@careerpath.local");
      router.push("/dashboard");
    } catch {
      setError(isAuthOffline() ? (english ? "Session restoration was not confirmed. Reconnect and retry manually." : "Відновлення сесії не підтверджено. Відновіть з’єднання й повторіть вручну.") : t("auth.login.restoreError"));
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="text-center">
        <h2 className="text-2xl font-bold tracking-tight text-stone-900">{t("auth.login.title")}</h2>
        <p className="mt-2 text-sm text-stone-600">
          {t("auth.login.or")}{" "}
          <Link href="/register" className="font-medium text-indigo-600 hover:text-indigo-500">
            {t("auth.login.createAccount")}
          </Link>
        </p>
      </div>

      <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
        {offline && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{english ? "Your browser reports no connection. You can keep editing this form. Sign-in and session restoration need connectivity; retry manually when connected. Nothing is sent automatically." : "Браузер повідомляє про відсутність з’єднання. Можна редагувати форму. Вхід і відновлення сесії потребують зв’язку; повторіть вручну після відновлення. Нічого не надсилається автоматично."}</p>}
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
          />
        </div>

        {error && (
          <div role="alert" className="text-sm text-rose-600 bg-rose-50 p-3 rounded-md border border-rose-200">
            {error}
          </div>
        )}

        <Button type="submit" className="w-full" isLoading={isLoading} disabled={offline || isLoading}>
          {t("auth.register.signIn")}
        </Button>

        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-stone-200" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-stone-400">{t("auth.login.quickAccess")}</span>
          </div>
        </div>

        <div className="space-y-2">
          <Button
            type="button"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
            onClick={handleRestoreSession}
            disabled={offline || isLoading}
            isLoading={isLoading}
          >
            {t("auth.login.restore")}
          </Button>

          <Button
            type="button"
            variant="secondary"
            className="w-full text-xs font-medium"
            onClick={handleDemoLogin}
          >
            {t("auth.login.demo")}
          </Button>
        </div>
      </form>
    </>
  );
}

