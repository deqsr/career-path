"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (password.length < 12) {
      setError("Пароль має містити щонайменше 12 символів");
      return;
    }

    setIsLoading(true);

    try {
      const { access_token } = await api.register(email, password);
      setAuth(access_token, email);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Помилка реєстрації");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <div className="text-center">
        <h2 className="text-2xl font-bold tracking-tight text-stone-900">Створити акаунт</h2>
        <p className="mt-2 text-sm text-stone-600">
          Вже маєте акаунт?{" "}
          <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
            Увійти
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
            helperText="Мінімум 12 символів"
          />
        </div>

        {error && (
          <div className="text-sm text-rose-600 bg-rose-50 p-3 rounded-md border border-rose-200">
            {error}
          </div>
        )}

        <Button type="submit" className="w-full" isLoading={isLoading}>
          Зареєструватися
        </Button>
      </form>
    </>
  );
}
