"use client";

import { createClientId } from "@/lib/ids";
import * as React from "react";
import { api } from "@/lib/api";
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
  timestamp: string;
}

interface AskAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  context: AskAiContext;
}

export function AskAiDrawer({ isOpen, onClose, context }: AskAiDrawerProps) {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [inputMessage, setInputMessage] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [showContextPreview, setShowContextPreview] = React.useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const chatContainerRef = React.useRef<HTMLDivElement>(null);
  const isInitialScrollDoneRef = React.useRef(false);

  // Initialize with welcoming mentor message when opened
  React.useEffect(() => {
    if (isOpen && messages.length === 0) {
      const topicName = context.stepTitle || context.taskTitle || "цього завдання";
      setMessages([
        {
          id: "welcome-1",
          role: "assistant",
          content: `Привіт! Я твій **Senior Backend Mentor**. Я маю повний доступ до умови задачі, теорії та коду, який ти зараз пишеш у редакторі.\n\nЗапитай мене про архітектурний сенс концепції, чому виникає помилка, або як це працює в продакшні. Готових відповідей я не спойлерю, але допоможу тобі прийти до рішення самостійно! 💡`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    }
  }, [isOpen, context.stepTitle, context.taskTitle, messages.length]);

  // Focus textarea when opened
  React.useEffect(() => {
    if (isOpen) {
      setTimeout(() => textareaRef.current?.focus(), 150);
    }
  }, [isOpen]);

  // Handle ESC key to close
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Auto-scroll to bottom immediately when drawer opens
  React.useEffect(() => {
    if (isOpen) {
      isInitialScrollDoneRef.current = false;
      const jumpToBottom = () => {
        if (chatContainerRef.current) {
          chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
        messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
      };

      jumpToBottom();
      const raf = requestAnimationFrame(() => {
        jumpToBottom();
        setTimeout(() => {
          isInitialScrollDoneRef.current = true;
        }, 150);
      });
      return () => cancelAnimationFrame(raf);
    } else {
      isInitialScrollDoneRef.current = false;
    }
  }, [isOpen]);

  // Auto-scroll to bottom of messages: instant on initial open, smooth for active user/assistant messages
  React.useEffect(() => {
    if (!isOpen) return;

    if (!isInitialScrollDoneRef.current) {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      }
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputMessage).trim();
    if (!query || isLoading) return;

    isInitialScrollDoneRef.current = true;

    const userMsg: Message = {
      id: createClientId("u"),
      role: "user",
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsLoading(true);

    try {
      const res = await api.mentor({
        message: query,
        node_id: context.nodeId || "python-core",
        code: context.currentCode || undefined,
        task_title: context.taskTitle || undefined,
        task_prompt: context.taskPrompt || undefined,
        step_title: context.stepTitle || undefined,
        theory_context: context.theoryContext || undefined,
        code_output: context.codeOutput || undefined,
      });

      const aiMsg: Message = {
        id: createClientId("a"),
        role: "assistant",
        content: res.content,
        model: res.model,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: unknown) {
      const error = err as Error;
      setMessages((prev) => [
        ...prev,
        {
          id: createClientId("err"),
          role: "assistant",
          content: `⚠️ Не вдалося зв'язатися з наставником: ${error.message || "Спробуйте ще раз"}.`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const quickPrompts = [
    {
      icon: Lightbulb,
      label: "Для чого це в реальному бекенді?",
      prompt: "Поясни простими словами, для чого ця концепція або задача потрібна в реальній розробці бекенду та як вона використовується в продакшні?",
    },
    {
      icon: Bug,
      label: "Чому мій код видає помилку?",
      prompt: "Поглянь на мій поточний код та вивід терміналу. Де саме криється логічна або синтаксична помилка? Дай підказку до виправлення.",
    },
    {
      icon: HelpCircle,
      label: "Дай підказку до розв'язку",
      prompt: "Підкажи концептуальний напрямок для розв'язання цієї задачі, але не пиши готовий код, щоб я розібрався сам.",
    },
    {
      icon: Cpu,
      label: "Як це працює під капотом?",
      prompt: "Поясни, як саме це реалізовано всередині Python (робота з пам'яттю, типами даних або протоколами)?",
    },
  ];

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs z-50 transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <aside
        aria-label="Панель ШІ-наставника"
        className="fixed right-0 top-0 bottom-0 z-50 w-full sm:max-w-md md:max-w-lg lg:max-w-xl bg-white shadow-2xl flex flex-col border-l border-stone-200 animate-in slide-in-from-right duration-250 ease-out"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-stone-900 text-sm sm:text-base leading-tight">
                  ШІ-Наставник
                </h3>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3 text-amber-500" /> Senior Backend
                </span>
              </div>
              <p className="text-xs text-stone-500 truncate mt-0.5">
                {context.stepTitle || context.taskTitle || "Консультація до матеріалу"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-xl transition-colors cursor-pointer"
            title="Закрити (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Attached Context Collapsible Pill */}
        <div className="bg-indigo-50/40 border-b border-indigo-100/60 px-4 py-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowContextPreview(!showContextPreview)}
            className="w-full flex items-center justify-between text-xs text-indigo-900 hover:text-indigo-950 font-medium cursor-pointer"
          >
            <div className="flex items-center gap-1.5 truncate">
              <FileCode2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="truncate">
                Контекст задачі та коду синхронізовано
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-indigo-600 shrink-0 ml-2">
              <span>{showContextPreview ? "Приховати" : "Деталі"}</span>
              {showContextPreview ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </div>
          </button>

          {showContextPreview && (
            <div className="mt-2.5 pt-2 border-t border-indigo-100 text-xs space-y-2 max-h-48 overflow-y-auto pr-1">
              {context.stepTitle && (
                <div>
                  <span className="font-bold text-stone-700">Крок уроку:</span>{" "}
                  <span className="text-stone-600">{context.stepTitle}</span>
                </div>
              )}
              {context.taskPrompt && (
                <div>
                  <span className="font-bold text-stone-700">Умова:</span>{" "}
                  <span className="text-stone-600 line-clamp-2">
                    {context.taskPrompt}
                  </span>
                </div>
              )}
              {context.currentCode && (
                <div>
                  <span className="font-bold text-stone-700">Ваш код:</span>
                  <pre className="mt-1 p-2 bg-[#18181b] text-emerald-400 font-mono text-[11px] rounded-lg overflow-x-auto max-h-24">
                    {context.currentCode}
                  </pre>
                </div>
              )}
              {context.codeOutput && (
                <div>
                  <span className="font-bold text-rose-700">Останній вивід/помилка:</span>
                  <pre className="mt-1 p-2 bg-rose-50 text-rose-800 font-mono text-[11px] rounded-lg overflow-x-auto max-h-20 border border-rose-200">
                    {context.codeOutput}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Messages Scroll Area */}
        <div ref={chatContainerRef} className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-2.5 ${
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
                className={`max-w-[85%] rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed space-y-1.5 shadow-2xs ${
                  m.role === "user"
                    ? "bg-stone-900 text-white rounded-tr-xs"
                    : "bg-stone-100/90 text-stone-900 border border-stone-200/80 rounded-tl-xs"
                }`}
              >
                <div className="whitespace-pre-wrap font-sans">
                  {renderFormattedContent(m.content)}
                </div>

                <div
                  className={`text-[10px] flex items-center gap-2 pt-1 ${
                    m.role === "user" ? "text-stone-400 justify-end" : "text-stone-400"
                  }`}
                >
                  <span>{m.timestamp}</span>
                  {m.model && (
                    <span className="text-[9px] bg-stone-200/70 text-stone-600 px-1.5 py-0.2 rounded font-mono">
                      {m.model}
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
              <div className="bg-stone-100 border border-stone-200 rounded-2xl rounded-tl-xs p-3.5 text-xs text-stone-600 flex items-center gap-2 shadow-2xs">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                <span>ШІ-Наставник аналізує код та контекст задачі...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Question Chips */}
        <div className="px-4 py-2 bg-stone-50/50 border-t border-stone-200 overflow-x-auto flex items-center gap-1.5 shrink-0 scrollbar-none">
          {quickPrompts.map((qp, idx) => {
            const Icon = qp.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(qp.prompt)}
                disabled={isLoading}
                className="shrink-0 px-2.5 py-1 text-[11px] font-medium text-stone-700 bg-white hover:bg-stone-100 border border-stone-200/80 rounded-full flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Icon className="w-3 h-3 text-indigo-600" />
                <span>{qp.label}</span>
              </button>
            );
          })}
        </div>

        {/* Input Bar */}
        <div className="p-3 sm:p-4 border-t border-stone-200 bg-white shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-end gap-2"
          >
            <textarea
              ref={textareaRef}
              rows={2}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="Поставте запитання наставнику (Enter для відправки)..."
              disabled={isLoading}
              style={{ outline: "none", boxShadow: "none" }}
              className="flex-1 bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-xs sm:text-sm text-stone-900 placeholder-stone-400 resize-none focus:border-indigo-500 focus:bg-white transition-colors"
            />

            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              className="p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl disabled:opacity-40 transition-colors cursor-pointer shadow-xs shrink-0"
              title="Надіслати повідомлення"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <div className="text-[10px] text-stone-400 mt-1.5 text-center">
            ШІ-наставник підказує та навчає мислити, не розкриваючи повний розв&apos;язок передчасно.
          </div>
        </div>
      </aside>
    </>
  );
}

// Simple helper to cleanly render markdown paragraphs and code snippets
function renderFormattedContent(text: string) {
  const parts = text.split(/(```[\s\S]*?```)/g);

  return parts.map((part, idx) => {
    if (part.startsWith("```")) {
      const match = part.match(/```(\w*)\n?([\s\S]*?)```/);
      const code = match ? match[2] : part.slice(3, -3);
      return (
        <pre
          key={idx}
          className="my-2 p-2.5 bg-[#18181b] text-emerald-300 font-mono text-[11px] rounded-lg overflow-x-auto border border-stone-800"
        >
          <code>{code}</code>
        </pre>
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
                    <strong key={sIdx} className="font-bold text-stone-950">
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
