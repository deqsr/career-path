"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/lib/i18n";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const setAuth = useAuthStore((s) => s.setAuth);
  
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const { access_token } = await api.login(email, password);
      setAuth(access_token, email);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || t("auth.login.error"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setAuth("demo-access-token", "demo@careerpath.local");
    router.push("/dashboard");
  };

  const handleRestoreSession = async () => {
    setIsLoading(true);
    try {
      const { access_token } = await api.restoreDevSession();
      setAuth(access_token, "local@careerpath.local");
      router.push("/dashboard");
    } catch {
      setError(t("auth.login.restoreError"));
    } finally {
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
          <div className="text-sm text-rose-600 bg-rose-50 p-3 rounded-md border border-rose-200">
            {error}
          </div>
        )}

        <Button type="submit" className="w-full" isLoading={isLoading}>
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

