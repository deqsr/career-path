"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Menu, Bell } from "lucide-react";

export interface TopBarProps {
  onMenuClick: () => void;
}

const PATH_TITLES: Record<string, string> = {
  "/dashboard": "Дашборд",
  "/roadmap": "Дорожня карта",
  "/reviews": "Повторення",
  "/notes": "Нотатки",
  "/mentor": "Наставник",
  "/interviews": "Співбесіди",
  "/settings": "Налаштування",
};

export function TopBar({ onMenuClick }: TopBarProps) {
  const pathname = usePathname();
  
  // Basic breadcrumb generation
  const getTitle = () => {
    if (PATH_TITLES[pathname]) return PATH_TITLES[pathname];
    if (pathname.startsWith("/modules/")) return "Модуль";
    if (pathname.startsWith("/lessons/")) return "Урок";
    if (pathname.startsWith("/tasks/")) return "Завдання";
    return "Платформа";
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-x-4 border-b border-stone-200 bg-white px-4 shadow-sm sm:gap-x-6 sm:px-6 lg:px-8">
      <button
        type="button"
        className="-m-2.5 p-2.5 text-stone-700 lg:hidden"
        onClick={onMenuClick}
      >
        <span className="sr-only">Відкрити меню</span>
        <Menu className="h-6 w-6" aria-hidden="true" />
      </button>

      {/* Separator */}
      <div className="h-6 w-px bg-stone-200 lg:hidden" aria-hidden="true" />

      <div className="flex flex-1 gap-x-4 self-stretch lg:gap-x-6">
        <div className="flex flex-1 items-center">
          <h1 className="text-xl font-semibold leading-6 text-stone-900">{getTitle()}</h1>
        </div>
        <div className="flex items-center gap-x-4 lg:gap-x-6">
          <button type="button" className="-m-2.5 p-2.5 text-stone-400 hover:text-stone-500">
            <span className="sr-only">Сповіщення</span>
            <Bell className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
