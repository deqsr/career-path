"use client";

import { isMentorOffline, useMentorOffline } from "./connection";
import { getMentorFallbackReason, mentorFallbackMessage, type MentorFallbackReason } from "./fallback";
import { MentorComparison } from "./MentorComparison";
import { MentorConversationExport } from "./MentorConversationExport";
import { MentorLoadedHistorySearch, emptyLoadedHistorySearch, findLoadedTextMatches, nextLoadedMatch } from "./MentorLoadedHistorySearch";
import { useTranslation } from "@/lib/i18n";
import { TutorModePicker, type TutorMode } from "./TutorModePicker";
import { MentorWorkflowPicker, mentorWorkflows, type MentorWorkflowId } from "./MentorWorkflowPicker";
import { createClientId } from "@/lib/ids";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/api";
import { useMentorStore } from "@/lib/store";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Sparkles,
  Send,
  Bot,
  User,
  Settings,
  RotateCcw,
  Code,
  Copy,
  Check,
  RefreshCw,
  Search,
} from "lucide-react";

type Message = {
  id: string;
  sender: "user" | "mentor";
  content: string;
  model?: string;
  fallbackReason?: MentorFallbackReason;
  requestedModel?: string;
  ruleOnlyRequested?: boolean;
  modeNotice?: boolean;
  styleNotice?: boolean;
  attachmentReceipt?: { workflow: "included" | "omitted" | "none"; code: "included" | "omitted" | "none" };
  localeNotice?: { requested: "en" | "uk"; acknowledged: boolean };
  localNotice?: "welcome" | "cleared";
  timestamp: string;
};

type ExplanationStyle = "" | "example" | "steps" | "conceptual";
type ResponseLanguage = "" | "app" | "en" | "uk";
type SendRecovery = "none" | "needs-history" | "messages" | "empty" | "history-unavailable";

function connectionFieldsReady(settings: { apiBaseUrl: string; model: string; apiKey: string; fallbacks: string }): boolean {
  try {
    const url = new URL(settings.apiBaseUrl);
    const fallbacks = settings.fallbacks.split(",").map(value => value.trim()).filter(Boolean);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash
      && settings.apiBaseUrl === settings.apiBaseUrl.trim() && Boolean(settings.model.trim())
      && settings.model === settings.model.trim() && settings.model.length <= 160
      && Boolean(settings.apiKey.trim()) && settings.apiKey.length <= 512 && /^[\x20-\x7e]+$/.test(settings.apiKey)
      && fallbacks.length <= 5 && fallbacks.every(model => model.length <= 160);
  } catch { return false; }
}

function MentorChatContent() {
  const searchParams = useSearchParams();
  const { locale } = useTranslation();
  const english = locale === "en";
  const offline = useMentorOffline();
  const [tutorMode, setTutorMode] = React.useState<TutorMode>("mentor");
  const [explanationStyle, setExplanationStyle] = React.useState<ExplanationStyle>("");
  const [responseLanguage, setResponseLanguage] = React.useState<ResponseLanguage>("");
  const [nextModel, setNextModel] = React.useState("");
  const [workflow, setWorkflow] = React.useState<MentorWorkflowId | null>(null);
  const [customInstruction, setCustomInstruction] = React.useState<string | null>(null);
  const initialPrompt = searchParams.get("prompt");

  const mentorStore = useMentorStore();
  const configured = connectionFieldsReady(mentorStore);
  const configuredModels = Array.from(new Set([mentorStore.model, ...mentorStore.fallbacks.split(",").map(value => value.trim())])).filter(Boolean);
  const modelSelectionValid = !nextModel || (configured && configuredModels.includes(nextModel));
  const [messages, setMessages] = React.useState<Message[]>([
    {
      id: "welcome",
      sender: "mentor",
      content: "",
      localNotice: "welcome",
      timestamp: "",
    },
  ]);
  const [input, setInput] = React.useState(initialPrompt || "");
  const [codeSnippet, setCodeSnippet] = React.useState("");
  const [showCodeInput, setShowCodeInput] = React.useState(false);
  const [includeWorkflow, setIncludeWorkflow] = React.useState(true);
  const [includeCode, setIncludeCode] = React.useState(true);
  const [isLoading, setIsLoading] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [isReindexing, setIsReindexing] = React.useState(false);
  const [reindexMsg, setReindexMsg] = React.useState<number | "error" | null>(null);
  const [historyFailed, setHistoryFailed] = React.useState(false);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [sendRecovery, setSendRecovery] = React.useState<SendRecovery>("none");
  const sendFailed = sendRecovery !== "none";
  const [comparisonRevision, setComparisonRevision] = React.useState(0);
  const [historySearchOpen, setHistorySearchOpen] = React.useState(false);
  const [historySearch, setHistorySearch] = React.useState(emptyLoadedHistorySearch);
  const searchToggleRef = React.useRef<HTMLButtonElement>(null);

  const resetHistorySearch = React.useCallback(() => {
    setHistorySearchOpen(false);
    setHistorySearch(emptyLoadedHistorySearch);
  }, []);

  const chatContainerRef = React.useRef<HTMLDivElement>(null);
  const isInitialScrollDoneRef = React.useRef(false);
  const sendLock = React.useRef(false);
  const historyLock = React.useRef(false);
  const scrollChatToEnd = React.useCallback((behavior: ScrollBehavior = "auto") => {
    const container = chatContainerRef.current;
    if (container) container.scrollTo({ top: container.scrollHeight, behavior });
  }, []);

  const loadHistory = React.useCallback((recoveringSend = false) => {
    if (isMentorOffline()) { setHistoryFailed(true); return; }
    if (sendLock.current || historyLock.current) return;
    historyLock.current = true;
    if (recoveringSend) setSendRecovery("needs-history");
    resetHistorySearch();
    setHistoryLoading(true);
    setHistoryFailed(false);
    api.mentorHistory()
      .then((data) => {
        if (!Array.isArray(data.messages) || data.messages.some(message => !message ||
          (message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string" ||
          (message.model != null && typeof message.model !== "string") ||
          (message.timestamp != null && typeof message.timestamp !== "string"))) {
          throw new Error("Invalid mentor history");
        }
        if (data.messages.length > 0) {
          const loaded: Message[] = data.messages.map((m, idx) => ({
            id: `hist-${idx}`,
            sender: m.role === "user" ? "user" : "mentor",
            content: m.content,
            model: m.model ?? undefined,
            timestamp: m.timestamp ?? "",
          }));
          resetHistorySearch();
          setMessages(loaded);
          setComparisonRevision(revision => revision + 1);
        }
        // A history response is useful for manual inspection, not an exact send receipt.
        if (recoveringSend) setSendRecovery(data.messages.length > 0 ? "messages" : "empty");
      })
      .catch(() => {
        setHistoryFailed(true);
        if (recoveringSend) setSendRecovery("history-unavailable");
      })
      .finally(() => {
        historyLock.current = false;
        setHistoryLoading(false);
        requestAnimationFrame(() => {
          scrollChatToEnd();
          setTimeout(() => {
            isInitialScrollDoneRef.current = true;
          }, 100);
        });
      });
  }, [resetHistorySearch, scrollChatToEnd]);

  React.useEffect(() => { loadHistory(); }, [loadHistory]);

  React.useEffect(() => {
    // Keep auto-scroll inside the message pane; never move the page or composer.
    scrollChatToEnd(isInitialScrollDoneRef.current ? "smooth" : "auto");
  }, [messages, isLoading, scrollChatToEnd]);


  const preset = workflow ? mentorWorkflows[workflow][locale] : null;
  const instruction = preset ? (customInstruction ?? preset.instruction) : "";
  const hasInstruction = Boolean(instruction.trim());
  const hasCode = Boolean(codeSnippet.trim());
  const parts = [includeWorkflow ? instruction.trim() : "", input.trim()];
  if (includeCode && hasCode) parts.push(`\`\`\`python\n${codeSnippet}\n\`\`\``);
  const outgoing = parts.filter(Boolean).join("\n\n");
  const tooLong = Array.from(outgoing).length > 8_000;
  const canSend = !sendFailed && !offline && !historyLoading && !isLoading && !tooLong && modelSelectionValid && !!(input.trim() || (includeCode && hasCode));

  const handleSend = async () => {
    if (!canSend || sendLock.current || historyLock.current || isMentorOffline()) return;
    sendLock.current = true;
    const requestedLocale = responseLanguage === "app" || (!configured && !responseLanguage) ? locale : responseLanguage;
    const requestedModel = configured ? nextModel || undefined : undefined;
    const ruleOnlyRequested = !configured;

    isInitialScrollDoneRef.current = true;

    const userMsg: Message = {
      id: createClientId(),
      sender: "user",
      content: outgoing,
      requestedModel,
      ruleOnlyRequested,
      attachmentReceipt: {
        workflow: hasInstruction ? (includeWorkflow ? "included" : "omitted") : "none",
        code: hasCode ? (includeCode ? "included" : "omitted") : "none",
      },
      timestamp: new Date().toISOString(),
    };

    // Retain the exact composer and selections until a response is confirmed.
    setIsLoading(true);

    try {
      const fallbacksArray = mentorStore.fallbacks
        ? mentorStore.fallbacks.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      const res = await api.mentor({
        ...(configured ? {
          api_base_url: mentorStore.apiBaseUrl,
          model: requestedModel ?? mentorStore.model,
          api_key: mentorStore.apiKey,
          fallback_models: requestedModel ? [] : fallbacksArray,
        } : {}),
        message: userMsg.content,
        ...(tutorMode === "socratic" ? { mode: tutorMode } : {}),
        ...(explanationStyle ? { explanation_style: explanationStyle } : {}),
        ...(requestedLocale ? { response_locale: requestedLocale } : {}),
      });

      const mentorMsg: Message = {
        id: createClientId(),
        sender: "mentor",
        content: res.content,
        model: res.model,
        fallbackReason: getMentorFallbackReason(res) ?? undefined,
        requestedModel,
        ruleOnlyRequested,
        modeNotice: tutorMode === "socratic" && !("mode" in res && res.mode === "socratic"),
        styleNotice: Boolean(explanationStyle),
        localeNotice: requestedLocale ? {
          requested: requestedLocale,
          acknowledged: "response_locale_requested" in res && res.response_locale_requested === requestedLocale,
        } : undefined,
        timestamp: new Date().toISOString(),
      };
      resetHistorySearch();
      setMessages((prev) => [...prev, userMsg, mentorMsg]);
      if (includeWorkflow) {
        setWorkflow(null);
        setCustomInstruction(null);
      }
      setInput("");
      if (includeCode) {
        setCodeSnippet("");
        setShowCodeInput(false);
      }
      setExplanationStyle("");
      setResponseLanguage("");
      setNextModel("");
    } catch {
      // No response was confirmed. Keep the draft; the server may still have received it.
      setSendRecovery("needs-history");
    } finally {
      sendLock.current = false;
      setIsLoading(false);
    }
  };

  const searchLoadedHistory = (query: string) => {
    setHistorySearch({ query, matches: findLoadedTextMatches(chatContainerRef.current, query), activeId: null });
  };

  const navigateHistorySearch = (direction: -1 | 1) => {
    const id = nextLoadedMatch(historySearch, direction);
    const container = chatContainerRef.current;
    if (!id || !container) return;
    const row = Array.from(container.querySelectorAll<HTMLElement>("[data-mentor-search-message]"))
      .find(element => element.dataset.mentorSearchMessage === id);
    if (!row) return;
    setHistorySearch({ ...historySearch, activeId: id });
    // Scroll the chat pane, not the whole page, and keep focus on navigation.
    const offset = row.getBoundingClientRect().top - container.getBoundingClientRect().top;
    container.scrollTop = Math.max(0, container.scrollTop + offset - 8);
  };

  const closeHistorySearch = () => {
    resetHistorySearch();
    searchToggleRef.current?.focus();
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleReindex = async () => {
    if (isMentorOffline() || isReindexing) return;
    setIsReindexing(true);
    setReindexMsg(null);
    try {
      const res = await api.reindex();
      setReindexMsg(res.indexed);
      setTimeout(() => setReindexMsg(null), 4000);
    } catch {
      setReindexMsg("error");
      setTimeout(() => setReindexMsg(null), 4000);
    } finally {
      setIsReindexing(false);
    }
  };

  return (
    <div className="min-w-0 max-w-4xl mx-auto flex flex-col min-h-[calc(100dvh-140px)]">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between pb-4 border-b border-stone-200 gap-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <h1 className="font-bold text-stone-900 text-lg">{english ? "AI mentor" : "ШІ-Наставник"}</h1>
            <div className="flex items-center gap-2 text-xs text-stone-500">
              {configured ? <>
                <span>{english ? "Model:" : "Модель:"}</span>
                <Badge variant="neutral">{mentorStore.model}</Badge>
              </> : <Badge variant="neutral">{english ? "Rule-based help only" : "Лише підказки за правилами"}</Badge>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            ref={searchToggleRef}
            variant="ghost"
            size="sm"
            disabled={historyLoading}
            aria-expanded={historySearchOpen}
            onClick={() => historySearchOpen ? closeHistorySearch() : setHistorySearchOpen(true)}
            className="text-stone-500 hover:text-stone-800 text-xs h-8"
          >
            <Search className="w-3.5 h-3.5 mr-1" /> {english ? "Find messages" : "Знайти повідомлення"}
          </Button>
          {reindexMsg !== null && (
            <span className="text-xs text-emerald-600 bg-emerald-50 px-2 py-1 rounded">
              {reindexMsg === "error" ? (english ? "Indexing failed" : "Помилка індексації")
                : reindexMsg > 0 ? (english ? `Indexed ${reindexMsg} items` : `Проіндексовано: ${reindexMsg}`)
                  : (english ? "No new fragments were indexed; the model may be unavailable." : "Нових фрагментів не проіндексовано; модель може бути недоступна.")}
            </span>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReindex}
            disabled={isReindexing || offline}
            className="text-stone-500 hover:text-stone-800 text-xs h-8"
            title={english ? "Refresh the course RAG index" : "Оновити векторну RAG базу з матеріалами курсу"}
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${isReindexing ? "animate-spin" : ""}`} />
            {isReindexing ? (english ? "Indexing…" : "Індексація...") : (english ? "Refresh RAG" : "Оновити RAG")}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            disabled={isLoading || historyLoading || sendFailed}
            onClick={() => {
              isInitialScrollDoneRef.current = false;
              setTutorMode("mentor");
              setExplanationStyle("");
              setResponseLanguage("");
              setNextModel("");
              setComparisonRevision(revision => revision + 1);
              resetHistorySearch();
              setMessages([
                {
                  id: "welcome",
                  sender: "mentor",
                  content: "",
                  localNotice: "cleared",
                  timestamp: "",
                },
              ]);
            }}
            className="text-stone-500 hover:text-stone-800 text-xs h-8"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" /> {english ? "Clear view" : "Очистити"}
          </Button>

          <Link href="/settings">
            <Button variant="ghost" size="sm" className="text-stone-500 hover:text-stone-800 text-xs h-8">
              <Settings className="w-3.5 h-3.5 mr-1" /> {english ? "Settings" : "Налаштування"}
            </Button>
          </Link>
        </div>
      </div>

      {offline && <p role="status" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        {english ? "Your browser reports no connection. Draft, selections and open history stay in this tab. Sending, history refresh and indexing are paused; reconnect and retry manually. Nothing is queued or resubmitted automatically."
          : "Браузер повідомляє про відсутність з’єднання. Чернетка, параметри й відкрита історія залишаються в цій вкладці. Надсилання, оновлення історії та індексацію призупинено. Після відновлення зв’язку повторіть дію вручну; автоматичного надсилання немає."}
      </p>}
      {historyFailed && !sendFailed && <div role="status" className="py-2 text-xs text-stone-600">
        {english ? "Previous messages could not be loaded." : "Не вдалося завантажити попередні повідомлення."}
        <button type="button" disabled={offline || historyLoading || isLoading} onClick={() => loadHistory()} className="ml-2 font-semibold text-indigo-800 underline disabled:opacity-50">
          {historyLoading ? (english ? "Loading…" : "Завантаження…") : (english ? "Reload history" : "Оновити історію")}
        </button>
      </div>}
      {historySearchOpen && <MentorLoadedHistorySearch
        search={historySearch}
        english={english}
        onQuery={searchLoadedHistory}
        onNavigate={navigateHistorySearch}
        onClose={closeHistorySearch}
      />}
      <MentorComparison key={comparisonRevision} messages={messages.filter(message => message.sender === "mentor" && !message.localNotice && message.model !== "error" && Boolean(message.content.trim()))} english={english} />
      <MentorConversationExport
        key={JSON.stringify([comparisonRevision, messages.length, messages.at(-1)?.id, locale])}
        messages={messages}
        english={english}
      />
      {!configured && <p role="status" className="mt-2 rounded-lg border border-stone-200 bg-stone-50 p-2 text-xs text-stone-700">
        {english ? "No usable model connection is configured for this tab. Sending requests generic rule-based help only, not AI or code analysis. Configure a model and re-enter your key in " : "Для цієї вкладки немає придатного підключення до моделі. Надсилання запитує лише загальну підказку за правилами, не ШІ чи аналіз коду. Налаштуй модель і введи ключ у "}
        <Link href="/settings" className="font-semibold underline">{english ? "Settings" : "Налаштуваннях"}</Link>.
      </p>}
      {/* Messages Stream */}
      {/* Give the conversation its own readable viewport even when optional tools expand. */}
      <div id="mentor-conversation" ref={chatContainerRef} role="region" aria-label={english ? "Mentor conversation" : "Діалог наставника"} tabIndex={0}
        className="min-w-0 min-h-64 h-[min(48dvh,36rem)] lg:flex-auto max-h-[36rem] shrink-0 scroll-mt-16 overflow-y-auto py-6 space-y-5 pr-1 scrollbar-thin focus-visible:outline-2 focus-visible:outline-indigo-600">
        {messages.map((msg) => {
          const isUser = msg.sender === "user";
          // Older history stores only the legacy model marker, not diagnostic details.
          const fallbackReason = !isUser ? (msg.fallbackReason ?? getMentorFallbackReason(msg)) : null;
          const content = msg.localNotice === "welcome"
            ? (english ? "Hi! I am your Python Backend learning mentor. Ask about a concept, a bug, or interview practice. What would you like to explore?"
              : "Привіт! Я твій персональний ІІ-наставник з Python Backend розробки. Допоможу розібрати складні концепції (AsyncIO, архітектуру FastAPI, транзакції PostgreSQL, патерни проектування), знайти баг у коді або провести тренувальну співбесіду. Чим можу допомогти сьогодні?")
            : msg.localNotice === "cleared"
              ? (english ? "The local conversation view is cleared. What would you like to discuss?" : "Локальний вигляд діалогу очищено. Про що бажаєте поговорити?")
              : msg.model === "error"
                ? (english ? "Could not contact the mentor. Check your model and endpoint in Settings." : "Не вдалося зв’язатися з наставником. Перевірте модель та адресу в налаштуваннях.")

                : msg.content;
          const timestamp = msg.timestamp && !Number.isNaN(Date.parse(msg.timestamp))
            ? new Date(msg.timestamp).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
            : msg.localNotice ? (english ? "Now" : "Зараз") : (english ? "Earlier" : "Раніше");
          return (
            <div
              key={msg.id}
              data-mentor-search-message={!msg.localNotice && msg.model !== "error" ? msg.id : undefined}
              className={`flex min-w-0 gap-3 max-w-[88%] ${isUser ? "ml-auto flex-row-reverse" : "mr-auto"} ${historySearch.activeId === msg.id ? "rounded-2xl ring-2 ring-indigo-500 ring-offset-4" : ""}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
                  isUser
                    ? "bg-indigo-600 text-white"
                    : "bg-indigo-50 text-indigo-700 border border-indigo-100"
                }`}
              >
                {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                <div
                  className={`p-4 rounded-2xl text-sm leading-relaxed ${
                    isUser
                      ? "bg-indigo-600 text-white rounded-tr-xs shadow-xs"
                      : "bg-white border border-stone-200/90 text-stone-800 rounded-tl-xs shadow-xs"
                  }`}
                >
                  {fallbackReason && <p role="status" className="mb-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-950">
                    <strong>{english ? "Rule-based guidance (not AI)." : "Підказка за правилами (не ШІ)."}</strong>{" "}
                    {mentorFallbackMessage(fallbackReason, english)}{" "}
                    <Link href="/settings" className="font-semibold underline">{english ? "Model settings" : "Налаштування моделі"}</Link>
                  </p>}
                  {msg.modeNotice && <p role="status" className="mb-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{english ? "The server did not confirm Socratic mode. This is not a confirmed Socratic response." : "Сервер не підтвердив сократівський режим. Цю відповідь не підтверджено як сократівську."}</p>}
                  {msg.styleNotice && <p className="mb-2 text-xs text-stone-600">{english ? "Explanation format requested; the server does not confirm that the model followed it." : "Формат пояснення запитано; сервер не підтверджує, що модель його дотрималася."}</p>}
                  {msg.localeNotice && <p role="status" className="mb-2 text-xs text-stone-600">
                    {msg.localeNotice.requested === "en" ? "English" : "Українська"}:{" "}
                    {msg.localeNotice.acknowledged
                      ? (english ? "Language request acknowledged; the model’s actual response language is not verified." : "Сервер підтвердив запит мови; фактичну мову відповіді моделі не перевірено.")
                      : (english ? "The server did not acknowledge the requested language." : "Сервер не підтвердив запит обраної мови.")}
                  </p>}
                  {msg.ruleOnlyRequested && <p role="status" className={`mb-2 text-xs ${isUser ? "text-indigo-100" : "text-stone-600"}`}>
                    {isUser || fallbackReason
                      ? (english ? "Rule-based help requested; no model connection was sent." : "Запитано підказку за правилами; підключення до моделі не передано.")
                      : (english ? "Unexpected reply: the server did not confirm rule-based guidance. Do not treat this as verified AI output." : "Неочікувана відповідь: сервер не підтвердив підказку за правилами. Не вважай її підтвердженою відповіддю ШІ.")}
                  </p>}
                  {msg.requestedModel && <p className={`mb-2 text-xs ${isUser ? "text-indigo-100" : "text-stone-600"}`} role="status">
                    {english ? "Requested model: " : "Запитана модель: "}{msg.requestedModel}.{" "}
                    {!isUser && (!fallbackReason && msg.model === msg.requestedModel
                      ? (english ? "Server reported the requested model ID; provider identity is not independently verified." : "Сервер повідомив запитаний ID; фактичного провайдера незалежно не перевірено.")
                      : (english ? "No response from this model was confirmed. Any rule-based guidance is not AI." : "Відповідь цієї моделі не підтверджено. Підказка за правилами не є ШІ."))}
                  </p>}
                  {msg.attachmentReceipt && (msg.attachmentReceipt.workflow !== "none" || msg.attachmentReceipt.code !== "none") && (
                    <p className="mb-1 text-xs text-indigo-100">
                      {english ? "Selected for request:" : "Обрано для запиту:"}{" "}
                      {([["workflow", english ? "Instruction" : "Інструкція"], ["code", english ? "Code" : "Код"]] as const)
                        .filter(([key]) => msg.attachmentReceipt?.[key] !== "none")
                        .map(([key, label]) => `${label}: ${msg.attachmentReceipt?.[key] === "included" ? (english ? "included" : "додано") : (english ? "omitted" : "вилучено")}`).join(" · ")}
                    </p>
                  )}
                  <div
                    data-mentor-search-body={!msg.localNotice && msg.model !== "error" ? msg.id : undefined}
                    className={`prose prose-sm max-w-none [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto ${isUser ? "prose-invert" : "prose-stone"}`}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
                  </div>
                </div>

                <div className={`flex flex-wrap items-center gap-2 text-[10px] text-stone-400 px-1 ${isUser ? "justify-end" : "justify-start"}`}>
                  <span>{timestamp}</span>
                  {(fallbackReason || (msg.model && msg.model !== "error")) && (
                    <>
                      <span>•</span>
                      <span>{fallbackReason ? (english ? "Rule-based self-check (not AI)" : "Шаблон самоперевірки (не ШІ)") : msg.model}</span>
                    </>
                  )}
                  {!isUser && (
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, content)}
                      className="hover:text-stone-600 transition-colors ml-1"
                      title={english ? "Copy response" : "Копіювати відповідь"}
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex gap-3 max-w-[80%] mr-auto items-center">
            <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-4 bg-white border border-stone-200 rounded-2xl rounded-tl-xs text-xs text-stone-500 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce" />
              <div className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce [animation-delay:0.2s]" />
              <div className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce [animation-delay:0.4s]" />
              <span className="ml-1">{english ? "The mentor is preparing a response…" : "Наставник аналізує запит та готує відповідь..."}</span>
            </div>
          </div>
        )}
      </div>

      <TutorModePicker value={tutorMode} onChange={setTutorMode} english={english} disabled={isLoading} />
      <div className="my-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
        <label htmlFor="mentor-explanation-style" className="font-semibold">
          {english ? "Next answer format" : "Формат наступної відповіді"}
        </label>
        <select id="mentor-explanation-style" value={explanationStyle} disabled={isLoading}
          onChange={(event) => setExplanationStyle(event.target.value as ExplanationStyle)}
          className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900 disabled:opacity-50">
          <option value="">{english ? "Default" : "Стандартний"}</option>
          <option value="example">{english ? "One example" : "Один приклад"}</option>
          <option value="steps">{english ? "Step by step" : "Крок за кроком"}</option>
          <option value="conceptual">{english ? "Conceptual model" : "Концептуальна модель"}</option>
        </select>
        {tutorMode === "socratic" && <span>{english ? "Shapes the hint or question, not a ready-made solution."
          : "Змінює підказку чи запитання, а не дає готовий розв’язок."}</span>}
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-stone-600">
        <label htmlFor="mentor-response-language" className="font-semibold">
          {english ? "Next reply language" : "Мова наступної відповіді"}
        </label>
        <select id="mentor-response-language" value={responseLanguage} disabled={isLoading}
          onChange={event => setResponseLanguage(event.target.value as ResponseLanguage)}
          className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900 disabled:opacity-50">
          <option value="">{configured ? (english ? "Model default" : "За замовчуванням моделі") : (english ? "Interface language (rule-based)" : "Мова інтерфейсу (за правилами)")}</option>
          <option value="app">{english ? "Use interface language" : "Мова інтерфейсу"}</option>
          <option value="en">English</option>
          <option value="uk">Українська</option>
        </select>
        <span>{english ? "Affects new explanatory text only; code and quotes stay original." : "Лише для нового пояснення; код і цитати залишаються оригінальними."}</span>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-stone-600">
        <label htmlFor="mentor-next-model" className="font-semibold">{english ? "Model for the next request" : "Модель для наступного запиту"}</label>
        <select id="mentor-next-model" value={nextModel} disabled={isLoading}
          onChange={event => setNextModel(event.target.value)}
          className="max-w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900 disabled:opacity-50">
          <option value="">{configured ? (english ? "Configured model chain" : "Налаштований ланцюжок моделей") : (english ? "Rule-based help only" : "Лише підказки за правилами")}</option>
          {!modelSelectionValid && <option value={nextModel} disabled>{english ? "Selection is no longer configured" : "Обраної моделі більше немає в налаштуваннях"}</option>}
          {configured && configuredModels.map(modelId => <option key={modelId} value={modelId}>{modelId}</option>)}
        </select>
        {configured && <span>{english ? "Explicit selection requests only that model for one message. No alternate model; rule-based guidance may still be returned." : "Явний вибір запитує лише цю модель для одного повідомлення. Без іншої моделі; можлива підказка за правилами."}</span>}
        {!modelSelectionValid && <p className="text-amber-900" role="status">{english ? "Choose an available model or rule-based help before sending." : "Перед надсиланням обери доступну модель або підказку за правилами."}</p>}
      </div>
      <fieldset disabled={isLoading}>
      <MentorWorkflowPicker
        locale={locale}
        selected={workflow}
        instruction={instruction}
        onEdit={setCustomInstruction}
        onSelect={(id) => { setWorkflow(id); setCustomInstruction(null); }}
      />
      </fieldset>

      {/* Code Snippet Drawer if open */}
      {showCodeInput && (
        <div className="p-3 bg-stone-50 rounded-xl mb-2 space-y-2 border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-stone-600 font-medium">
            <span className="font-mono">{english ? "Add a Python code snippet:" : "Вставити фрагмент коду Python:"}</span>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => setShowCodeInput(false)}
              className="text-stone-400 hover:text-stone-600"
            >
              {english ? "✕ Close" : "✕ Закрити"}
            </button>
          </div>
          <textarea
            value={codeSnippet}
            disabled={isLoading}
            onChange={(e) => setCodeSnippet(e.target.value)}
            rows={4}
            placeholder="def my_function():&#10;    ..."
            className="w-full p-2.5 bg-white text-stone-900 font-mono text-xs rounded-lg border border-stone-200 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      )}

      {/* Outgoing message preview and attachment opt-outs */}
      <div className="mb-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-600">
        <fieldset disabled={isLoading} className="flex flex-wrap gap-x-3 gap-y-1">
          <legend className="sr-only">{english ? "Optional material for next message" : "Додатковий матеріал наступного повідомлення"}</legend>
          {hasInstruction && <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={includeWorkflow} onChange={event => setIncludeWorkflow(event.target.checked)} />
            {english ? "Workflow instruction" : "Інструкція сценарію"} · {includeWorkflow ? (english ? "included" : "додано") : (english ? "omitted, kept in draft" : "вилучено, збережено в чернетці")}
          </label>}
          {hasCode && <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={includeCode} onChange={event => setIncludeCode(event.target.checked)} />
            {english ? "Code attachment" : "Фрагмент коду"} · {includeCode ? (english ? "included" : "додано") : (english ? "omitted, kept in draft" : "вилучено, збережено в чернетці")}
          </label>}
        </fieldset>
        <details className="mt-1">
          <summary className="cursor-pointer font-semibold text-stone-700">
            {english ? "Preview exact message" : "Переглянути точний текст повідомлення"} · {Array.from(outgoing).length}/8000
          </summary>
          <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded bg-white p-2 text-stone-800">{outgoing || (english ? "No message yet." : "Ще немає повідомлення.")}</pre>
        </details>
        <p className="mt-1">
          {configured ? (english
            ? "This preview is the message body; the next-request model selection and selected tutor options also apply. Text pasted into the question stays included; the server may retrieve course context. Review and remove secrets before sending."
            : "Це попередній перегляд тексту повідомлення; також діють налаштування моделі й обрані параметри наставника. Вставлений у запит текст залишається доданим; сервер може отримати контекст курсу. Перевір і прибери секрети перед надсиланням.")
            : (english ? "This message goes to Career Path’s conversation for generic rule-based help, not to an AI model. The template does not analyze optional code or context; omit private material before sending."
              : "Це повідомлення надходить у діалог Career Path для загальної підказки за правилами, не до моделі ШІ. Шаблон не аналізує додатковий код чи контекст; вилучи приватні матеріали перед надсиланням.")}
        </p>
      </div>

      {/* Input Area */}
      <div className="pt-2 border-t border-stone-200">
        <button type="button" aria-controls="mentor-conversation" onClick={() => {
          scrollChatToEnd();
          chatContainerRef.current?.focus({ preventScroll: true });
          chatContainerRef.current?.scrollIntoView({ block: "nearest" });
        }} className="mb-2 min-h-11 rounded-lg px-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-600">
          {english ? "↑ Read latest message" : "↑ Читати останнє повідомлення"}
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2 bg-white rounded-2xl border border-stone-300 p-2 shadow-xs focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 transition-all"
        >
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setShowCodeInput((prev) => !prev)}
            className={`p-2 rounded-xl transition-colors ${
              showCodeInput || codeSnippet
                ? "bg-indigo-50 text-indigo-600"
                : "text-stone-400 hover:text-stone-600 hover:bg-stone-100"
            }`}
            title={english ? "Add code snippet" : "Додати фрагмент коду"}
          >
            <Code className="w-5 h-5" />
          </button>

          <textarea
            value={input}
            disabled={isLoading}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={preset ? 2 : 1}
            aria-label={english ? "Your question or context" : "Твоє запитання або контекст"}
            placeholder={preset?.hint ?? (english ? "Ask a question about your code or course…" : "Запитай про свій код чи завдання курсу…")}
            className="min-w-0 flex-1 max-h-32 resize-none px-2 py-1.5 text-sm focus:outline-hidden text-stone-900 placeholder:text-stone-400"
          />

          <Button
            type="submit"
            disabled={!canSend}
            aria-label={english ? "Send message" : "Надіслати повідомлення"}
            size="sm"
            className="rounded-xl px-4 h-9 bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
        {sendFailed && <div className="mt-2 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <p role="alert">{english
            ? "No mentor response was confirmed. Your draft and selections remain. Sending is paused: the first request may already have reached the server. Check history before deciding whether another send is necessary."
            : "Відповідь наставника не підтверджено. Чернетка та параметри залишилися у формі. Надсилання призупинено: перший запит міг уже надійти на сервер. Перевірте історію, перш ніж вирішувати, чи потрібно надсилати ще раз."}</p>
          {sendRecovery !== "needs-history" && <p role="status">{sendRecovery === "messages"
            ? (english ? "Server history loaded. Use Read latest message to inspect it. History has no exact receipt for this request; it may still complete." : "Історію завантажено. Скористайтеся «Читати останнє повідомлення», щоб переглянути її. В історії немає точного підтвердження цього запиту; він ще може завершитися.")
            : sendRecovery === "empty"
              ? (english ? "The server returned no history messages; the local view is unchanged. This does not prove the first request failed." : "Сервер не повернув повідомлень історії; локальний вигляд не змінено. Це не доводить, що перший запит не виконався.")
              : (english ? "History could not be checked. The first request may still complete." : "Не вдалося перевірити історію. Перший запит ще може завершитися.")}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={offline || historyLoading || isLoading} onClick={() => loadHistory(true)} className="min-h-11 rounded-lg border border-amber-300 bg-white px-3 font-semibold disabled:opacity-50">
              {historyLoading ? (english ? "Checking history…" : "Перевіряємо історію…") : (english ? "Check server history" : "Перевірити історію сервера")}
            </button>
            {sendRecovery !== "needs-history" && <button type="button" disabled={historyLoading || isLoading} onClick={() => setSendRecovery("none")} className="min-h-11 rounded-lg border border-amber-300 bg-white px-3 font-semibold disabled:opacity-50">
              {english ? "Acknowledge duplicate risk and enable Send" : "Підтвердити ризик повтору й дозволити надсилання"}
            </button>}
          </div>
          <p className="text-xs">{english ? "Acknowledging the risk does not send anything or clear your draft. A later explicit Send can duplicate the request; nothing is retried automatically." : "Підтвердження ризику нічого не надсилає й не очищає чернетку. Подальше явне надсилання може повторити запит; автоматичних повторів немає."}</p>
        </div>}
        {tooLong ? (
          <p role="alert" className="mt-1 text-xs text-rose-700">
            {english ? "Over 8,000 characters. Shorten the instruction, context or code before sending." : "Понад 8 000 символів. Скороти інструкцію, контекст або код перед надсиланням."}
          </p>
        ) : (preset || showCodeInput || codeSnippet) && (
          <p className="mt-1 text-xs text-stone-500">
            {english ? "Remove API keys, tokens and personal data before sending." : "Перед надсиланням прибери ключі API, токени та персональні дані."}
          </p>
        )}
      </div>
    </div>
  );
}

export default function MentorPage() {
  const { locale } = useTranslation();
  return (
    <React.Suspense fallback={<div className="p-8 text-stone-400">{locale === "en" ? "Loading mentor…" : "Завантаження наставника..."}</div>}>
      <MentorChatContent />
    </React.Suspense>
  );
}
