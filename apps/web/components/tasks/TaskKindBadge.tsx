import * as React from "react";
import { Brain, Code2, Layers, Lightbulb, Sparkles } from "lucide-react";

export function TaskKindBadge({ kind }: { kind?: string }) {
  if (kind === "thinking") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300/80 px-2.5 py-0.5 rounded-md shadow-2xs">
        <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
        🧩 На подумати
      </span>
    );
  }
  if (kind === "cognitive" || kind === "abstract_thinking") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 bg-purple-50/80 border border-purple-200/70 px-2.5 py-0.5 rounded-md shadow-2xs">
        <Brain className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
        Когнітивний розвиток
      </span>
    );
  }
  if (kind === "system_design" || kind === "architecture") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50/80 border border-indigo-200/70 px-2.5 py-0.5 rounded-md shadow-2xs">
        <Layers className="w-3.5 h-3.5 text-indigo-600" />
        Системний дизайн
      </span>
    );
  }
  if (kind === "creativity" || kind === "lateral") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50/80 border border-amber-200/70 px-2.5 py-0.5 rounded-md shadow-2xs">
        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
        Креативність
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50/80 border border-emerald-200/70 px-2.5 py-0.5 rounded-md shadow-2xs">
      <Code2 className="w-3.5 h-3.5 text-emerald-600" />
      Код
    </span>
  );
}
