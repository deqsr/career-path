"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Code2, Target, Brain, ArrowRight } from "lucide-react";

export default function LandingPage() {
  const router = useRouter();
  const { isAuthenticated, hydrate } = useAuthStore();
  const [isHydrated, setIsHydrated] = React.useState(false);

  React.useEffect(() => {
    hydrate();
    setIsHydrated(true);
  }, [hydrate]);

  React.useEffect(() => {
    if (isHydrated && isAuthenticated) {
      router.push("/dashboard");
    }
  }, [isHydrated, isAuthenticated, router]);

  if (!isHydrated) return null;

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <header className="py-6 px-8 border-b border-stone-200 bg-white flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">CP</div>
          <span className="font-semibold text-lg tracking-tight">career/path</span>
        </div>
        <div className="flex gap-4">
          <Link href="/login">
            <Button variant="ghost">Увійти</Button>
          </Link>
          <Link href="/register">
            <Button variant="primary">Реєстрація</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center py-20 px-4">
        <div className="max-w-3xl text-center space-y-8">
          <h1 className="text-5xl font-extrabold tracking-tight text-stone-900 sm:text-6xl">
            Навчайся так, щоб пояснити, написати й показати.
          </h1>
          <p className="text-xl text-stone-600 max-w-2xl mx-auto">
            Україномовна платформа переходу до першої роботи Python Backend розробником. Від основ до складних архітектурних рішень.
          </p>
          <div className="flex justify-center gap-4 pt-4">
            <Link href="/register">
              <Button size="lg" className="group">
                Почати навчання
                <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mt-24">
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4 text-indigo-600">
              <Target className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">Чіткий план</h3>
            <p className="text-stone-600 text-sm">Структурована дорожня карта без зайвої інформації. Тільки те, що потрібно для роботи.</p>
          </div>
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-600">
              <Code2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">Практика</h3>
            <p className="text-stone-600 text-sm">Реальні задачі, проєкти та код-рев'ю. Пиши код з першого дня навчання.</p>
          </div>
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200 text-center">
            <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4 text-amber-600">
              <Brain className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold mb-2">Інтервальне повторення</h3>
            <p className="text-stone-600 text-sm">Вбудована система карток для запам'ятовування термінів та концепцій назавжди.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
