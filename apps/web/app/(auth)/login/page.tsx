"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export default function LoginPage() {
  const router = useRouter();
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
      setError(err.message || "Помилка авторизації");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = () => {
    setAuth("demo-access-token", "demo@careerpath.local");
    router.push("/dashboard");
  };

  return (
    <>
      <div className="text-center">
        <h2 className="text-2xl font-bold tracking-tight text-stone-900">З поверненням</h2>
        <p className="mt-2 text-sm text-stone-600">
          Або{" "}
          <Link href="/register" className="font-medium text-indigo-600 hover:text-indigo-500">
            створіть новий акаунт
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
            label="Пароль"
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
          Увійти
        </Button>

        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-stone-200" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-stone-400">Або для розробки</span>
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          className="w-full text-xs font-medium"
          onClick={handleDemoLogin}
        >
          Швидкий вхід у Demo-режимі
        </Button>
      </form>
    </>
  );
}

