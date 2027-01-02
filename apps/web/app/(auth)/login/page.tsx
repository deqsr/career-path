"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { CredentialFields } from "../CredentialFields";
import { useAuthFormReady } from "../useAuthFormReady";
import { Button } from "@/components/ui/Button";
import styles from "../../publicEditorial.module.css";
import { isAuthOffline, useAuthOffline } from "../connection";
import { useTranslation } from "@/lib/i18n";
import { isReviewDemoSignup, reviewAuthHref, reviewSignInDestination } from "@/lib/reviewSignupIntent";

// Backend demo and local restore are development-only. Production builds never advertise them.
const developmentQuickAccess = process.env.NODE_ENV === "development";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams().toString();
  const demoArrival = isReviewDemoSignup(search);
  const destination = reviewSignInDestination(search);
  const { t, locale } = useTranslation();
  const english = locale === "en";
  const offline = useAuthOffline();
  const ready = useAuthFormReady();
  const setAuth = useAuthStore((s) => s.setAuth);
  
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const submitting = React.useRef(false);
  const errorRef = React.useRef<HTMLDivElement>(null);
  const errorId = React.useId();
  React.useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || isAuthOffline() || submitting.current) return;
    submitting.current = true;
    setError("");
    setIsLoading(true);

    try {
      const { access_token } = await api.login(email, password);
      setAuth(access_token, email);
      router.push(destination);
    } catch (err: unknown) {
      setError(isAuthOffline() ? (english ? "Sign-in was not confirmed. Reconnect and retry manually." : "Вхід не підтверджено. Відновіть з’єднання й повторіть вручну.") : err instanceof Error ? err.message : t("auth.login.error"));
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  const handleDemoLogin = () => {
    if (!ready || !developmentQuickAccess) return;
    setAuth("demo-access-token", "demo@careerpath.local");
    router.push(destination);
  };

  const handleRestoreSession = async () => {
    if (!ready || !developmentQuickAccess || isAuthOffline() || submitting.current) return;
    submitting.current = true;
    setError("");
    setIsLoading(true);
    try {
      const { access_token } = await api.restoreDevSession();
      setAuth(access_token, "local@careerpath.local");
      router.push(destination);
    } catch {
      setError(isAuthOffline() ? (english ? "Session restoration was not confirmed. Reconnect and retry manually." : "Відновлення сесії не підтверджено. Відновіть з’єднання й повторіть вручну.") : t("auth.login.restoreError"));
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="min-w-0">
        <h1 className="text-[1.85rem] font-semibold leading-tight tracking-[-0.035em] sm:text-[2.15rem]">{t("auth.login.title")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
          {t("auth.login.or")}{" "}
          <Link href={reviewAuthHref("/register", search)} className={`inline-flex min-h-11 items-center font-semibold underline ${styles.link}`}>
            {t("auth.login.createAccount")}
          </Link>
        </p>
        {demoArrival && <p className={`mt-2 rounded-[6px] border border-border bg-surface-alt p-3 text-sm leading-relaxed ${styles.accent}`}>
          {english ? "Sign in to continue your AI review practice. No AI model connection is needed."
            : "Увійдіть, щоб продовжити практику рев’ю AI. Підключення AI-моделі не потрібне."}
        </p>}
      </div>

      <form method="post" className="mt-5 space-y-5" onSubmit={handleSubmit}>
        {!ready && <p role="status" className="text-sm text-text-secondary">{english ? "Preparing the secure form. JavaScript is required to continue." : "Готуємо захищену форму. Для продовження потрібен JavaScript."}</p>}
        {offline && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{english ? "Your browser reports no connection. You can keep editing this form. Sign-in and session restoration need connectivity; retry manually when connected. Nothing is sent automatically." : "Браузер повідомляє про відсутність з’єднання. Можна редагувати форму. Вхід і відновлення сесії потребують зв’язку; повторіть вручну після відновлення. Нічого не надсилається автоматично."}</p>}
        <CredentialFields email={email} password={password} onEmailChange={setEmail} onPasswordChange={setPassword}
          passwordLabel={t("auth.password")} mode="login" english={english} busy={isLoading} ready={ready} errorId={error ? errorId : undefined} />

        {error && (
          <div id={errorId} ref={errorRef} tabIndex={-1} role="alert" className="break-words text-sm text-rose-800 bg-rose-50 p-3 rounded-md border border-rose-200 focus-visible:ring-2 focus-visible:ring-rose-500">
            {error}
          </div>
        )}

        <Button type="submit" className={`min-h-12 w-full h-auto whitespace-normal py-2.5 text-base font-semibold shadow-none ${styles.primary}`} isLoading={isLoading} disabled={!ready || offline || isLoading}>
          {t("auth.register.signIn")}
        </Button>

        {developmentQuickAccess && <>
        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-surface-raised px-2 text-text-muted">{t("auth.login.quickAccess")}</span>
          </div>
        </div>

        <div className="space-y-2">
          <Button
            type="button"
            className={`min-h-11 w-full h-auto whitespace-normal py-2 font-medium shadow-none ${styles.secondary}`}
            onClick={handleRestoreSession}
            disabled={!ready || offline || isLoading}
            isLoading={isLoading}
          >
            {t("auth.login.restore")}
          </Button>

          <Button
            type="button"
            variant="secondary"
            className={`min-h-11 w-full h-auto whitespace-normal py-2 text-xs font-medium shadow-none ${styles.secondary}`}
            onClick={handleDemoLogin}
            disabled={!ready}
          >
            {t("auth.login.demo")}
          </Button>
        </div>
        </>}
      </form>
    </>
  );
}


export default function LoginPage() {
  const { locale } = useTranslation();
  return <React.Suspense fallback={<p role="status" className="text-sm text-text-secondary">{locale === "en" ? "Loading sign-in…" : "Завантажуємо вхід…"}</p>}>
    <LoginForm />
  </React.Suspense>;
}
