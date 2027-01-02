import { useTranslation } from "@/lib/i18n";
import * as React from "react";
import { NOTE_TEMPLATES, NoteTemplate } from "./NoteUtils";
import { Sparkles, ArrowRight } from "lucide-react";

interface NoteTemplatesGalleryProps {
  onSelectTemplate: (template: NoteTemplate) => void;
  onStartBlank: () => void;
}

export function NoteTemplatesGallery({
  onSelectTemplate,
  onStartBlank,
}: NoteTemplatesGalleryProps) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  return (
    <div className="py-8 px-4 sm:px-6 max-w-4xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-xs font-semibold text-indigo-700">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          {t("Інженерні структуровані шаблони", "Structured engineering templates")}
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
          {t("Почніть нотатку з перевіреної структури", "Start with a structured note")}
        </h3>
        <p className="text-xs sm:text-sm text-stone-500 max-w-lg mx-auto">
          {t("Оберіть один із готових інженерних патернів або почніть із чистого аркуша.", "Choose an engineering pattern or start from a blank page.")}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {NOTE_TEMPLATES.map((tmpl) => (
          <button
            key={tmpl.id}
            type="button"
            onClick={() => onSelectTemplate(tmpl)}
            className="group p-4 bg-white hover:bg-indigo-50/40 rounded-2xl border border-stone-200 hover:border-indigo-300 shadow-2xs hover:shadow-sm text-left transition-all flex flex-col justify-between space-y-3 cursor-pointer"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xl p-2 rounded-xl bg-stone-50 group-hover:bg-white group-hover:scale-110 transition-transform">
                  {tmpl.icon}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md">
                  {tmpl.badge}
                </span>
              </div>
              <h4 className="text-sm font-bold text-stone-900 group-hover:text-indigo-600 transition-colors">
                {tmpl.title}
              </h4>
              <p className="text-xs text-stone-500 line-clamp-2 leading-relaxed">
                {tmpl.description}
              </p>
            </div>

            <div className="pt-2 border-t border-stone-100 flex items-center text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform">
              <span>{tmpl.id === "blank" ? t("Створити порожню", "Start blank") : t("Застосувати шаблон", "Apply template")}</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
