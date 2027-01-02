"use client";

import { isDrawerOffline, useDrawerOffline } from "./connection";
import { getMentorFallbackReason, mentorFallbackMessage, type MentorFallbackReason } from "./fallback";
import { createClientId } from "@/lib/ids";
import * as React from "react";
import { createPortal } from "react-dom";
import { api } from "@/lib/api";
import { useMentorStore } from "@/lib/store";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import {
  Sparkles,
  X,
  Send,
  Bot,
  User,
  ChevronDown,
  ChevronUp,
  FileCode2,
  HelpCircle,
  Lightbulb,
  Bug,
  Cpu,
  RefreshCw,
  Copy,
} from "lucide-react";

export interface AskAiContext {
  taskTitle?: string;
  taskPrompt?: string;
  stepTitle?: string;
  theoryContext?: string;
  currentCode?: string;
  codeOutput?: string;
  nodeId?: string;
}

interface Message {
  id: string;
  role: "assistant" | "user";
  content: string;
  model?: string;
  fallbackReason?: MentorFallbackReason;
  requestedModel?: string;
  appDefaultRequested?: boolean;
  timestamp: string;
  localNotice?: "welcome" | "error";
  localeNotice?: { requested: "en" | "uk"; acknowledged: boolean };
  contextReceipt?: { included: ContextGroup[]; omitted: ContextGroup[] };
}

type ResponseLanguage = "" | "app" | "en" | "uk";
type ContextGroup = "task" | "theory" | "code" | "output";
const contextGroups: ContextGroup[] = ["task", "theory", "code", "output"];

interface AskAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  context: AskAiContext;
}

export function AskAiDrawer({ isOpen, onClose, context }: AskAiDrawerProps) {
  const { locale } = useTranslation();
  const english = locale === "en";
  const offline = useDrawerOffline();
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [inputMessage, setInputMessage] = React.useState("");
  const [responseLanguage, setResponseLanguage] = React.useState<ResponseLanguage>("");
  const [nextModel, setNextModel] = React.useState("");
  const [settingsReady, setSettingsReady] = React.useState(false);
  const mentorStore = useMentorStore();
  const hydrateMentor = useMentorStore(state => state.hydrate);
  const configured = Boolean(mentorStore.apiBaseUrl.trim() && mentorStore.model.trim() && mentorStore.apiKey.trim());
  const fallbacks = mentorStore.fallbacks.split(",").map(value => value.trim()).filter(Boolean);
  const configuredModels = Array.from(new Set([mentorStore.model, ...fallbacks])).filter(Boolean);
  const selectionValid = !nextModel || (configured && configuredModels.includes(nextModel));
  const [isLoading, setIsLoading] = React.useState(false);
  const [sendFailed, setSendFailed] = React.useState(false);
  const [failedQuickPrompt, setFailedQuickPrompt] = React.useState<string | null>(null);
  const [showContextPreview, setShowContextPreview] = React.useState(false);
  const [include, setInclude] = React.useState<Record<ContextGroup, boolean>>({ task: true, theory: true, code: true, output: true });
  const available: Record<ContextGroup, boolean> = {
    task: !!(context.taskTitle || context.taskPrompt), theory: !!(context.stepTitle || context.theoryContext),
    code: !!context.currentCode, output: !!context.codeOutput,
  };
  const contextLabels = english
    ? { task: "Task", theory: "Lesson theory", code: "Source code", output: "Terminal output" }
    : { task: "Завдання", theory: "Теорія уроку", code: "Вихідний код", output: "Вивід термінала" };
  const included = contextGroups.filter(group => available[group] && include[group]);
  const omitted = contextGroups.filter(group => available[group] && !include[group]);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const chatContainerRef = React.useRef<HTMLDivElement>(null);
  const isInitialScrollDoneRef = React.useRef(false);
  const sendLock = React.useRef(false);

  React.useEffect(() => {
    if (isOpen) {
      hydrateMentor();
      setSettingsReady(true);
    }
  }, [isOpen, hydrateMentor]);

  // Initialize with welcoming mentor message when opened
  React.useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: "welcome-1",
          role: "assistant",
          content: "",
          localNotice: "welcome",
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  }, [isOpen, context.stepTitle, context.taskTitle, messages.length]);

  const drawerRootRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const openerRef = React.useRef<HTMLElement | null>(null);
  const closeHandler = React.useRef(onClose);
  React.useEffect(() => { closeHandler.current = onClose; }, [onClose]);

  // The drawer is portalled to the body, so its background can be made inert
  // without hiding the editor or destroying the existing draft.
  React.useEffect(() => {
    if (!isOpen || !drawerRootRef.current) return;
    const root = drawerRootRef.current;
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body && !root.contains(document.activeElement)) openerRef.current = document.activeElement;
    const siblings = Array.from(document.body.children).filter((element): element is HTMLElement => element instanceof HTMLElement && element !== root);
    const previous = siblings.map(element => ({ element, inert: element.inert }));
    siblings.forEach(element => { element.inert = true; });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeHandler.current(); return; }
      if (event.key !== "Tab" || !panelRef.current) return;
      const controls = Array.from(panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')).filter(element => element.getClientRects().length > 0 && !element.matches(":disabled"));
      const first = controls[0], last = controls[controls.length - 1];
      if (!first || !last) return;
      if (!panelRef.current.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previous.forEach(({ element, inert }) => { element.inert = inert; });
      document.body.style.overflow = previousOverflow;
      const opener = openerRef.current;
      if (opener?.isConnected && !opener.matches(":disabled")) opener.focus({ preventScroll: true });
    };
  }, [isOpen]);

  const scrollFollowing = React.useRef(true);
  React.useEffect(() => {
    if (!isOpen) return;
    isInitialScrollDoneRef.current = false;
    scrollFollowing.current = true;
    if (chatContainerRef.current) chatContainerRef.current.scrollTop = 0;
  }, [isOpen]);

  // Scroll within the drawer only, without moving the underlying lesson or
  // forcing users who have scrolled up to read older messages to the bottom.
  React.useEffect(() => {
    if (!isOpen || !isInitialScrollDoneRef.current || !scrollFollowing.current) return;
    const container = chatContainerRef.current;
    if (!container) return;
    const end = messagesEndRef.current;
    const top = end ? container.scrollTop + end.getBoundingClientRect().bottom - container.getBoundingClientRect().bottom : container.scrollHeight;
    container.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [messages, isLoading, isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputMessage).trim();
    if (!query || isLoading || sendLock.current || !settingsReady || !selectionValid || isDrawerOffline()) return;
    sendLock.current = true;
    setSendFailed(false);
    setFailedQuickPrompt(null);
    const requestedModel = nextModel || undefined;
    const appDefaultRequested = !configured;
    const requestedLocale = responseLanguage === "app" ? locale : responseLanguage;

    isInitialScrollDoneRef.current = true;
    scrollFollowing.current = true;

    const userMsg: Message = {
      id: createClientId("u"),
      role: "user",
      content: query,
      requestedModel,
      appDefaultRequested,
      contextReceipt: { included, omitted },
      timestamp: new Date().toISOString(),
    };

    // Keep the typed draft and next-request choices until a response is confirmed.
    setIsLoading(true);

    try {
      const res = await api.mentor({
        ...(configured ? {
          api_base_url: mentorStore.apiBaseUrl,
          model: requestedModel ?? mentorStore.model,
          api_key: mentorStore.apiKey,
          fallback_models: requestedModel ? [] : fallbacks,
        } : {}),
        message: query,
        node_id: context.nodeId || "python-core",
        code: include.code ? context.currentCode || undefined : undefined,
        task_title: include.task ? context.taskTitle || undefined : undefined,
        task_prompt: include.task ? context.taskPrompt || undefined : undefined,
        step_title: include.theory ? context.stepTitle || undefined : undefined,
        theory_context: include.theory ? context.theoryContext || undefined : undefined,
        code_output: include.output ? context.codeOutput || undefined : undefined,
        ...(requestedLocale ? { response_locale: requestedLocale } : {}),
      });

      const aiMsg: Message = {
        id: createClientId("a"),
        role: "assistant",
        content: res.content,
        model: res.model,
        fallbackReason: getMentorFallbackReason(res) ?? undefined,
        requestedModel,
        appDefaultRequested,
        localeNotice: requestedLocale ? {
          requested: requestedLocale,
          acknowledged: "response_locale_requested" in res && res.response_locale_requested === requestedLocale,
        } : undefined,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg, aiMsg]);
      if (textToSend === undefined) setInputMessage("");
      setResponseLanguage("");
      setNextModel("");
    } catch {
      setSendFailed(true);
      // A quick-prompt failure must not overwrite a separately typed draft.
      setFailedQuickPrompt(textToSend === undefined ? null : query);
    } finally {
      sendLock.current = false;
      setIsLoading(false);
    }
  };

  const quickPrompts = [
    {
      icon: Lightbulb,
      label: english ? "Why does this matter in real backend work?" : "Для чого це в реальному бекенді?",
      prompt: english ? "Explain in simple terms why this concept matters in backend engineering and how it is used in production." : "Поясни простими словами, для чого ця концепція або задача потрібна в реальній розробці бекенду та як вона використовується в продакшні?",
    },
    {
      icon: Bug,
      label: english ? "Why does my code fail?" : "Чому мій код видає помилку?",
      prompt: english ? "Review my current code and terminal output. Where might the logical or syntax error be? Give a hint for checking it; do not claim you ran the code." : "Поглянь на мій поточний код та вивід терміналу. Де саме криється логічна або синтаксична помилка? Дай підказку до виправлення.",
    },
    {
      icon: HelpCircle,
      label: english ? "Give me a hint" : "Дай підказку до розв'язку",
      prompt: english ? "Give me a conceptual direction for solving the task, but do not provide finished code; let me work it out." : "Підкажи концептуальний напрямок для розв'язання цієї задачі, але не пиши готовий код, щоб я розібрався сам.",
    },
    {
      icon: Cpu,
      label: english ? "How does this work under the hood?" : "Як це працює під капотом?",
      prompt: english ? "Explain how this works internally in Python (memory, data types or protocols)." : "Поясни, як саме це реалізовано всередині Python (робота з пам'яттю, типами даних або протоколами)?",
    },
  ];

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div ref={drawerRootRef}>
      {/* Backdrop */}
      <div aria-hidden="true"
        className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs z-50 motion-safe:transition-opacity motion-safe:animate-in motion-safe:fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={english ? "AI mentor drawer" : "Панель ШІ-наставника"}
        className="fixed right-0 top-0 z-50 flex h-dvh max-h-dvh w-full min-w-0 flex-col bg-white shadow-2xl border-l border-stone-200 sm:max-w-md md:max-w-lg lg:max-w-xl motion-safe:animate-in motion-safe:slide-in-from-right duration-250 ease-out"
      >
        {/* Header */}
        <div className="p-3 sm:p-5 border-b border-stone-200 bg-stone-50/70 flex min-w-0 items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="font-bold text-stone-900 text-sm sm:text-base leading-tight">
                  {english ? "AI mentor" : "ШІ-Наставник"}
                </h3>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3 text-amber-500" /> Senior Backend
                </span>
              </div>
              <p className="text-xs text-stone-500 [overflow-wrap:anywhere] line-clamp-2 mt-0.5">
                {context.stepTitle || context.taskTitle || (english ? "Course assistance" : "Консультація до матеріалу")}
              </p>
            </div>
          </div>

          <button
            type="button"
            ref={closeButtonRef}
            onClick={onClose}
            aria-label={english ? "Close AI mentor" : "Закрити ШІ-наставника"}
            className="min-h-11 min-w-11 inline-flex shrink-0 items-center justify-center p-2 focus-visible:ring-2 focus-visible:ring-indigo-500 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-xl transition-colors cursor-pointer"
            title={english ? "Close (Esc)" : "Закрити (Esc)"}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div ref={chatContainerRef} onScroll={event => { const element = event.currentTarget; scrollFollowing.current = (messagesEndRef.current?.getBoundingClientRect().bottom ?? 0) - element.getBoundingClientRect().bottom < 120; }} className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain">
        {/* Attached Context Collapsible Pill */}
        <div className="min-w-0 bg-indigo-50/40 border-b border-indigo-100/60 px-3 py-2">
          <button
            type="button"
            aria-expanded={showContextPreview}
            aria-controls={showContextPreview ? "drawer-context-preview" : undefined}
            onClick={() => setShowContextPreview(!showContextPreview)}
            className="min-h-11 w-full flex items-center justify-between gap-2 rounded focus-visible:ring-2 focus-visible:ring-indigo-500 text-xs text-indigo-900 hover:text-indigo-950 font-medium cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="min-w-0 break-words">
                {english ? `Context attached: ${included.length} of ${included.length + omitted.length}` : `Додано контекст: ${included.length} з ${included.length + omitted.length}`}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-indigo-600 shrink-0 ml-2">
              <span>{showContextPreview ? (english ? "Hide" : "Приховати") : (english ? "Details" : "Деталі")}</span>
              {showContextPreview ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </div>
          </button>

          <fieldset disabled={isLoading} className="mt-2 grid min-w-0 grid-cols-1 min-[380px]:grid-cols-2 gap-1 text-xs">
            <legend className="sr-only">{english ? "Context for next request" : "Контекст наступного запиту"}</legend>
            {contextGroups.map(group => (
              <label key={group} className="flex min-h-11 min-w-0 flex-wrap items-center gap-1.5 text-stone-700">
                <input type="checkbox" checked={available[group] && include[group]} disabled={!available[group] || isLoading}
                  onChange={event => setInclude(previous => ({ ...previous, [group]: event.target.checked }))} className="size-5 shrink-0 accent-indigo-600" />
                {contextLabels[group]}
                <span className="text-[10px] text-stone-500">
                  {!available[group] ? (english ? "Unavailable" : "Немає даних")
                    : include[group] ? (english ? "Included" : "Додано") : (english ? "Omitted" : "Вилучено")}
                </span>
              </label>
            ))}
          </fieldset>
          <p className="mt-2 text-[10px] text-stone-600">
            {english
              ? "Included fields and your message may be sent to the configured model. The server can retrieve related course material from the module hint. Choices stay until changed."
              : "Додані поля й повідомлення можуть бути передані налаштованій моделі. Сервер може отримати пов’язаний матеріал курсу за кодом модуля. Вибір зберігається до зміни."}
          </p>
          {showContextPreview && (
            <div id="drawer-context-preview" tabIndex={0} role="region" aria-label={english ? "Context preview" : "Перегляд контексту"} className="mt-2.5 min-w-0 max-w-full [overflow-wrap:anywhere] pt-2 border-t border-indigo-100 text-xs space-y-2 max-h-48 overflow-auto pr-1 focus-visible:ring-2 focus-visible:ring-indigo-500">
              <p><span className="font-bold text-stone-700">{english ? "Module hint (always included):" : "Код модуля (завжди додається):"}</span> {context.nodeId || "python-core"}</p>
              {include.theory && context.stepTitle && (
                <div>
                  <span className="font-bold text-stone-700">{english ? "Lesson step:" : "Крок уроку:"}</span>{" "}
                  <span className="text-stone-600">{context.stepTitle}</span>
                </div>
              )}
              {include.task && context.taskTitle && <p><span className="font-bold text-stone-700">{english ? "Task:" : "Завдання:"}</span> {context.taskTitle}</p>}
              {include.theory && context.theoryContext && <p><span className="font-bold text-stone-700">{english ? "Lesson theory:" : "Теорія уроку:"}</span> {context.theoryContext}</p>}
              {include.task && context.taskPrompt && (
                <div>
                  <span className="font-bold text-stone-700">{english ? "Requirement:" : "Умова:"}</span>{" "}
                  <span className="text-stone-600">
                    {context.taskPrompt}
                  </span>
                </div>
              )}
              {include.code && context.currentCode && (
                <div>
                  <span className="font-bold text-stone-700">{english ? "Your code:" : "Ваш код:"}</span>
                  <pre tabIndex={0} aria-label={english ? "Your code" : "Ваш код"} className="mt-1 max-w-full p-2 focus-visible:ring-2 focus-visible:ring-indigo-500 bg-[#18181b] text-emerald-400 font-mono text-[11px] rounded-lg overflow-auto max-h-24">
                    {context.currentCode}
                  </pre>
                </div>
              )}
              {include.output && context.codeOutput && (
                <div>
                  <span className="font-bold text-rose-700">{english ? "Latest output/error:" : "Останній вивід/помилка:"}</span>
                  <pre tabIndex={0} aria-label={english ? "Terminal output" : "Вивід термінала"} className="mt-1 max-w-full p-2 focus-visible:ring-2 focus-visible:ring-indigo-500 bg-rose-50 text-rose-800 font-mono text-[11px] rounded-lg overflow-auto max-h-20 border border-rose-200">
                    {context.codeOutput}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        {offline && <p role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          {english ? "Your browser reports no connection. The draft, selected context, model, language and history stay in this open drawer. Reconnect to send manually; nothing is queued or resent automatically."
            : "Браузер повідомляє про відсутність з’єднання. Чернетка, обраний контекст, модель, мова й історія залишаються в цій панелі. Після відновлення зв’язку надішліть вручну; автоматичного надсилання немає."}
        </p>}
        {/* Messages Scroll Area */}
        <div role="log" aria-label={english ? "Mentor conversation" : "Розмова з наставником"} aria-live="polite" aria-relevant="additions" className="min-w-0 min-h-32 p-3 sm:p-5 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex min-w-0 items-start gap-2.5 ${
                m.role === "user" ? "flex-row-reverse" : "flex-row"
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0 ${
                  m.role === "user"
                    ? "bg-stone-800 text-white"
                    : "bg-indigo-600 text-white"
                }`}
              >
                {m.role === "user" ? (
                  <User className="w-4 h-4" />
                ) : (
                  <Bot className="w-4 h-4" />
                )}
              </div>

              <div
                className={`min-w-0 max-w-[85%] [overflow-wrap:anywhere] rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed space-y-1.5 shadow-2xs ${
                  m.role === "user"
                    ? "bg-stone-900 text-white rounded-tr-xs"
                    : "bg-stone-100/90 text-stone-900 border border-stone-200/80 rounded-tl-xs"
                }`}
              >
                {m.role === "assistant" && m.fallbackReason && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-950">
                  <strong>{english ? "Rule-based guidance (not AI)." : "Підказка за правилами (не ШІ)."}</strong>{" "}
                  {mentorFallbackMessage(m.fallbackReason, english)}{" "}
                  <Link href="/settings" onClick={onClose} className="font-semibold underline focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Model settings" : "Налаштування моделі"}</Link>
                </p>}
                {m.localeNotice && <p role="status" className="text-xs text-stone-600">
                  {m.localeNotice.requested === "en" ? "English" : "Українська"}:{" "}
                  {m.localeNotice.acknowledged
                    ? (english ? "Language request acknowledged; actual reply language is not verified." : "Запит мови підтверджено; фактичну мову відповіді не перевірено.")
                    : (english ? "The server did not acknowledge the selected language." : "Сервер не підтвердив обрану мову.")}
                </p>}
                {m.appDefaultRequested && <p className={`text-xs ${m.role === "user" ? "text-stone-300" : "text-stone-600"}`} role="status">
                  {english ? "App default requested; no configured model or AI response is guaranteed." : "Запитано стандартний режим застосунку; налаштована модель чи відповідь ШІ не гарантовані."}
                </p>}
                {m.requestedModel && <p role="status" className={`text-xs ${m.role === "user" ? "text-stone-300" : "text-stone-600"}`}>
                  {english ? "Requested model: " : "Запитана модель: "}{m.requestedModel}.{" "}
                  {m.role === "assistant" && (!m.fallbackReason && m.model === m.requestedModel
                    ? (english ? "Server reported the requested ID; provider identity is not independently verified." : "Сервер повідомив запитаний ID; фактичного провайдера незалежно не перевірено.")
                    : (english ? "No response from this model was confirmed. Rule-based guidance is not AI." : "Відповідь цієї моделі не підтверджено. Підказка за правилами не є ШІ."))}
                </p>}
                {m.contextReceipt && <p className="text-[10px] text-stone-300">
                  {english ? "Selected context for request:" : "Обраний контекст запиту:"}{" "}
                  {m.contextReceipt.included.length ? m.contextReceipt.included.map(group => contextLabels[group]).join(", ") : (english ? "none" : "немає")}.
                  {m.contextReceipt.omitted.length > 0 && <>{" "}{english ? "Omitted:" : "Вилучено:"} {m.contextReceipt.omitted.map(group => contextLabels[group]).join(", ")}.</>}
                </p>}
                <div className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] font-sans">
                  {renderFormattedContent(m.localNotice === "welcome"
                    ? (english
                      ? "**AI mentor** — ask about a concept, an error or how to verify a solution. You choose which available task, lesson, code and output fields to include in the request. Review the details before sending. Model replies may be wrong: verify them before accepting code."
                      : "**ШІ-наставник** — запитай про поняття, помилку чи перевірку рішення. Ти обираєш, які доступні поля задачі, уроку, коду та виводу додати до запиту. Перевір деталі перед надсиланням. Відповіді моделі можуть бути помилковими: перевіряй їх перед прийняттям коду.")
                    : m.localNotice === "error"
                      ? (english ? "⚠️ Could not contact the mentor. Try again." : "⚠️ Не вдалося зв’язатися з наставником. Спробуйте ще раз.")

                      : m.content)}
                </div>

                <div
                  className={`text-[10px] flex min-w-0 flex-wrap items-center gap-2 pt-1 ${
                    m.role === "user" ? "text-stone-400 justify-end" : "text-stone-400"
                  }`}
                >
                  <span>{new Date(m.timestamp).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</span>
                  {(m.fallbackReason || m.model) && (
                    <span className="min-w-0 max-w-full break-all text-[9px] bg-stone-200/70 text-stone-600 px-1.5 py-0.2 rounded font-mono">
                      {m.fallbackReason
                        ? (english ? "Rule-based guidance (not AI)" : "Шаблонна підказка (не ШІ)") : m.model}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Thinking indicator */}
          {isLoading && (
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div role="status" className="bg-stone-100 border border-stone-200 rounded-2xl rounded-tl-xs p-3.5 text-xs text-stone-600 flex items-center gap-2 shadow-2xs">
                <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin text-indigo-600" />
                <span>{english ? "Waiting for the mentor response…" : "ШІ-Наставник аналізує код та контекст задачі..."}</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2 border-t border-stone-200 bg-white px-3 py-2 text-xs text-stone-600">
          <label htmlFor="drawer-response-language" className="font-semibold">
            {english ? "Next reply language" : "Мова наступної відповіді"}
          </label>
          <select id="drawer-response-language" value={responseLanguage} disabled={isLoading}
            onChange={event => setResponseLanguage(event.target.value as ResponseLanguage)}
            className="min-h-11 min-w-0 max-w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
            <option value="">{english ? "Model default" : "За замовчуванням моделі"}</option>
            <option value="app">{english ? "Interface language" : "Мова інтерфейсу"}</option>
            <option value="en">English</option>
            <option value="uk">Українська</option>
          </select>
          <span>{english ? "New prose only; code and quotes stay original." : "Лише нове пояснення; код і цитати залишаються оригінальними."}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-stone-200 bg-white px-4 py-2 text-xs text-stone-600 shrink-0">
          <label htmlFor="drawer-next-model" className="font-semibold">{english ? "Model for the next request" : "Модель для наступного запиту"}</label>
          <select id="drawer-next-model" value={nextModel} disabled={isLoading || !settingsReady}
            onChange={event => setNextModel(event.target.value)}
            className="min-h-11 min-w-0 max-w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
            <option value="">{configured ? (english ? "Configured model chain" : "Налаштований ланцюжок") : (english ? "App default (model not configured)" : "Стандартний режим (модель не налаштовано)")}</option>
            {!selectionValid && <option value={nextModel} disabled>{english ? "Selection is no longer configured" : "Обраної моделі більше немає в налаштуваннях"}</option>}
            {configured && configuredModels.map(modelId => <option key={modelId} value={modelId}>{modelId}</option>)}
          </select>
          {nextModel && selectionValid && <p className="w-full break-all text-xs">{english ? "Selected model:" : "Обрана модель:"} {nextModel}</p>}
          {!selectionValid ? <p role="status" className="text-amber-900">{english ? "Choose an available model or the default before sending." : "Перед надсиланням обери доступну модель або стандартний режим."}</p>
            : !configured ? <p>{english ? "Send uses the app default and may return rule-based guidance. Configure a model in " : "Запит використовує стандартний режим і може повернути підказку за правилами. Налаштуй модель у "}<Link href="/settings" onClick={onClose} className="underline text-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500">{english ? "Settings" : "Налаштуваннях"}</Link>.</p>
            : <span>{english ? "Single model selection has no alternate model; rule-based guidance may still be returned." : "Для одного обраного ID немає іншої моделі; можлива підказка за правилами."}</span>}
        </div>

        {/* Quick Question Chips */}
        <div className="px-3 py-2 min-w-0 bg-stone-50/50 border-t border-stone-200 flex flex-wrap items-center gap-1.5">
          {quickPrompts.map((qp, idx) => {
            const Icon = qp.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(qp.prompt)}
                disabled={isLoading || offline || !settingsReady || !selectionValid}
                className="min-h-11 min-w-0 max-w-full px-2.5 py-1 focus-visible:ring-2 focus-visible:ring-indigo-500 text-[11px] font-medium text-stone-700 bg-white hover:bg-stone-100 border border-stone-200/80 rounded-full flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Icon className="w-3 h-3 text-indigo-600" />
                <span className="min-w-0 break-words text-left">{qp.label}</span>
              </button>
            );
          })}
        </div>

        </div>
        {/* Input Bar */}
        <div className="p-3 sm:p-4 border-t border-stone-200 bg-white min-w-0 shrink-0 max-h-[45dvh] overflow-y-auto overscroll-contain">
          {sendFailed && <div role="alert" className="mb-2 space-y-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
            <p>{english ? "No mentor response was confirmed. The server may already have received the request; verify connectivity and model settings before retrying manually. Your draft and choices remain." : "Відповідь наставника не підтверджено. Сервер міг уже отримати запит; перевірте зв’язок і налаштування моделі перед ручним повтором. Чернетка й параметри залишилися."}</p>
            {failedQuickPrompt && <><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{failedQuickPrompt}</p>
              <button type="button" disabled={offline || isLoading || !settingsReady || !selectionValid} onClick={() => void handleSendMessage(failedQuickPrompt)} className="min-h-11 max-w-full font-semibold underline focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">{english ? "Retry this quick question using current context choices" : "Повторити це швидке запитання з поточним вибором контексту"}</button></>}
          </div>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex min-w-0 items-end gap-2"
          >
            <textarea
              ref={textareaRef}
              rows={2}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={english ? "Ask the mentor (Enter to send)…" : "Поставте запитання наставнику (Enter для відправки)..."}
              disabled={isLoading}
              aria-label={english ? "Message to mentor" : "Повідомлення наставнику"}
              aria-describedby="drawer-send-help"
              className="flex-1 min-w-0 bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-xs sm:text-sm text-stone-900 placeholder-stone-400 resize-none focus:border-indigo-500 focus:bg-white focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors"
            />

            <button
              type="submit"
              disabled={isLoading || offline || !settingsReady || !selectionValid || !inputMessage.trim()}
              aria-label={english ? "Send message" : "Надіслати повідомлення"}
              className="min-h-11 min-w-11 p-3 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl disabled:opacity-40 transition-colors cursor-pointer shadow-xs shrink-0"
              title={english ? "Send message" : "Надіслати повідомлення"}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <div id="drawer-send-help" className="text-xs text-stone-600 mt-1.5 text-center">
            {english ? "Treat mentor replies as guidance, not proof. Remove secrets and personal data before sending." : "Сприймай відповіді як підказки, а не докази. Прибери секрети та персональні дані перед надсиланням."}
          </div>
        </div>
      </aside>
    </div>, document.body
  );
}

function DrawerCodeSnippet({ code }: { code: string }) {
  const { locale } = useTranslation();
  const english = locale === "en";
  const [status, setStatus] = React.useState<"idle" | "copied" | "manual">("idle");
  const pre = React.useRef<HTMLPreElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const version = React.useRef(0);

  async function copyCode() {
    const request = ++version.current;
    setStatus("idle");
    try {
      await navigator.clipboard.writeText(code);
      if (request === version.current && pre.current?.textContent === code) setStatus("copied");
    } catch {
      const element = pre.current;
      if (request !== version.current || !element || element.textContent !== code) return;
      if (document.activeElement === button.current || document.activeElement === document.body) {
        element.focus();
        const range = document.createRange();
        range.selectNodeContents(element);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setStatus("manual");
    }
  }

  return <div className="my-2 min-w-0 max-w-full rounded-lg border border-stone-800 bg-[#18181b] text-emerald-300">
    <div className="flex flex-wrap items-center justify-between gap-1 border-b border-stone-700 p-2">
      <button ref={button} type="button" onClick={() => void copyCode()} className="inline-flex min-h-11 max-w-full items-center gap-1 rounded px-2 text-xs font-semibold text-stone-200 hover:bg-stone-800 focus-visible:ring-2 focus-visible:ring-indigo-300">
        <Copy className="size-4 shrink-0" aria-hidden="true" /> {english ? "Copy code" : "Копіювати код"}
      </button>
      <p role="status" aria-atomic="true" className="text-xs text-stone-300">{status === "copied" ? (english ? "Copied." : "Скопійовано.") : status === "manual" ? (english ? "Clipboard unavailable. Select and copy manually." : "Буфер недоступний. Виділіть і скопіюйте вручну.") : ""}</p>
    </div>
    <pre ref={pre} tabIndex={0} aria-label={english ? "Code snippet" : "Фрагмент коду"} className="max-w-full overflow-x-auto p-2.5 font-mono text-[11px] focus-visible:ring-2 focus-visible:ring-indigo-300"><code>{code}</code></pre>
  </div>;
}

// Simple helper to cleanly render markdown paragraphs and code snippets
function renderFormattedContent(text: string) {
  const parts = text.split(/(```[\s\S]*?```)/g);

  return parts.map((part, idx) => {
    if (part.startsWith("```")) {
      const match = part.match(/```(\w*)\n?([\s\S]*?)```/);
      const code = match ? match[2] : part.slice(3, -3);
      return (
        <DrawerCodeSnippet key={idx} code={code} />
      );
    }

    // Bold tags & inline code
    const lines = part.split("\n");
    return (
      <div key={idx} className="space-y-1">
        {lines.map((line, lIdx) => {
          if (!line.trim()) return <div key={lIdx} className="h-1" />;
          return (
            <p key={lIdx}>
              {line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((sub, sIdx) => {
                if (sub.startsWith("`") && sub.endsWith("`")) {
                  return (
                    <code
                      key={sIdx}
                      className="bg-stone-200/80 text-stone-800 px-1 py-0.5 rounded font-mono text-[11px]"
                    >
                      {sub.slice(1, -1)}
                    </code>
                  );
                }
                if (sub.startsWith("**") && sub.endsWith("**")) {
                  return (
                    <strong key={sIdx} className="font-bold text-inherit">
                      {sub.slice(2, -2)}
                    </strong>
                  );
                }
                return sub;
              })}
            </p>
          );
        })}
      </div>
    );
  });
}
