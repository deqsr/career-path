"use client";

import * as React from "react";
import { isCurrentAuthSession, useAuthStore, useMentorStore } from "@/lib/store";
import { installNoteNavigationGuard } from "@/components/notes/noteNavigationGuard";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Save, User, Bot, Server } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { api } from "@/lib/api";
import { classifyModelFailure, modelFailureMessage, type ModelFailure } from "./modelTestFailure";
import { ModelBenchmark } from "./ModelBenchmark";
import { isSettingsOffline, useSettingsOffline } from "./connection";
import { ModelTestElapsed } from "./ModelTestElapsed";
import { FeedbackReport } from "./FeedbackReport";

type ModelDraft = { apiBaseUrl: string; model: string; apiKey: string; fallbacks: string };

function inspectModelDraft(draft: ModelDraft) {
  let endpointValid = false;
  let insecureTransport = false;
  try {
    const url = new URL(draft.apiBaseUrl.trim());
    endpointValid = ["https:", "http:"].includes(url.protocol)
      && !url.username && !url.password && !url.search && !url.hash && draft.apiBaseUrl.trim() === draft.apiBaseUrl;
    insecureTransport = url.protocol === "http:";
  } catch { /* Invalid URL is reported without echoing credentials. */ }
  const primary = draft.model.trim();
  const fallback = draft.fallbacks.split(",").map(model => model.trim()).filter(Boolean);
  const modelValid = Boolean(primary && primary.length <= 160 && primary === draft.model);
  const keyValid = Boolean(draft.apiKey.trim()) && draft.apiKey.length <= 512 && /^[\x20-\x7e]+$/.test(draft.apiKey);
  const fallbackValid = fallback.length <= 5 && fallback.every(model => model.length <= 160);
  const chain = primary ? [primary, ...fallback.filter(model => model !== primary)] : [];
  const duplicate = new Set([primary, ...fallback]).size !== [primary, ...fallback].length;
  return { endpointValid, insecureTransport, keyValid, modelValid, fallbackValid, chain, duplicate, fallback };
}

function ModelReadiness({ draft, english, revision }: { draft: ModelDraft; english: boolean; revision: number }) {
  const offline = useSettingsOffline();
  const check = inspectModelDraft(draft);
  const label = (en: string, uk: string) => english ? en : uk;
  const warnings = [
    !check.endpointValid && label("Enter an HTTP(S) base URL without credentials, query or fragment.", "Вкажи базову HTTP(S)-адресу без облікових даних, параметрів чи фрагмента."),
    !check.modelValid && label("Enter the provider's exact model ID (1–160 characters, no surrounding spaces).", "Вкажи точний ID моделі провайдера (1–160 символів, без пробілів по краях)."),
    !check.keyValid && label("An API key is needed for evidence-based AI features (up to 512 characters).", "Для доказових AI-функцій потрібен ключ API (до 512 символів)."),
    !check.fallbackValid && label("Use at most five fallback IDs of up to 160 characters each.", "Вкажи не більше п’яти резервних ID до 160 символів кожен."),
    check.insecureTransport && label("HTTP is not encrypted. For remote providers use HTTPS; private endpoints may be disabled by the server.", "HTTP не шифрується. Для віддаленого провайдера використовуй HTTPS; сервер може блокувати приватні адреси."),
    check.duplicate && label("Repeated model IDs may retry the same provider model instead of giving a useful alternative.", "Повторені ID можуть повторно викликати ту саму модель замість корисної альтернативи."),
  ].filter(Boolean);
  const valid = check.endpointValid && check.modelValid && check.keyValid && check.fallbackValid;
  const [testing, setTesting] = React.useState(false);
  const [result, setResult] = React.useState<{ revision: number; status: "ok"; elapsed?: number } | null>(null);
  const [failure, setFailure] = React.useState<{ revision: number; status: ModelFailure } | null>(null);
  const locked = React.useRef(false);
  const visibleResult = result?.revision === revision ? result.status : null;
  const visibleFailure = failure?.revision === revision ? failure.status : null;

  async function testPrimary() {
    if (locked.current || !valid || isSettingsOffline()) return;
    locked.current = true;
    setTesting(true);
    setFailure(null);
    const testedRevision = revision;
    try {
      const response = await api.preflightAIConnection({
        api_base_url: draft.apiBaseUrl,
        model: draft.model,
        api_key: draft.apiKey,
        fallback_models: [],
      });
      const ok = response.status === "ok" && response.capability === "json_completion" && response.model_selection === "primary";
      if (ok) setResult({ revision: testedRevision, status: "ok", elapsed: response.server_elapsed_ms });
      else setFailure({ revision: testedRevision, status: "unconfirmed" });
    } catch (failure: unknown) {
      // Never display upstream errors or the actual connection payload.
      setFailure({ revision: testedRevision, status: classifyModelFailure(failure) });
    } finally {
      locked.current = false;
      setTesting(false);
    }
  }

  return (
    <section className="min-w-0 space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4" aria-labelledby="model-readiness">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="model-readiness" className="font-semibold text-stone-900">{label("Model setup checklist", "Готовність налаштування моделей")}</h3>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${valid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>{valid ? label("Fields valid", "Поля коректні") : label("Review fields", "Перевір поля")}</span>
      </div>
      <p className="text-xs leading-relaxed text-stone-500">{label("The checklist validates fields locally. Network checks run only when you request them. Testing these fields does not apply or save them.", "Список перевіряє поля локально. Мережеві перевірки запускаються лише за твоєю дією. Тестування цих полів не застосовує й не зберігає їх.")}</p>
      {offline && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{label("Your browser reports no connection. You can edit and save your local settings. Network tests are paused; reconnect and retry manually. Prior results describe only the tested configuration.", "Браузер повідомляє про відсутність з’єднання. Локальні налаштування можна редагувати й зберігати. Мережеві тести призупинено; віднови зв’язок і повтори вручну. Попередні результати стосуються лише перевіреної конфігурації.")}</p>}
      <div className="min-w-0 space-y-2 rounded-lg border border-stone-200 bg-white p-3">
        <h4 className="text-sm font-semibold">{label("Test the selected primary model", "Перевірити обрану основну модель")}</h4>
        <p className="text-xs leading-relaxed text-stone-600">{label("Uses the entered key and a tiny fixed JSON prompt via the server. No learner code, notes or fallback models. This may use provider quota. It tests JSON completion only, not quality or reliability.", "Сервер використовує введений ключ і короткий фіксований JSON-запит. Без коду, нотаток чи резервних моделей. Це може використати ліміт провайдера. Перевіряється лише JSON-відповідь, а не якість чи надійність.")}</p>
        <Button type="button" variant="secondary" className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={testPrimary} disabled={testing || !valid || offline}>
          {testing ? label("Testing…", "Перевіряємо…") : label("Test primary model", "Перевірити основну модель")}
        </Button>
        <div role="status" aria-atomic="true" className="text-sm leading-relaxed">
          {testing && <p className="text-stone-600">{label("Waiting for the connection check…", "Очікуємо перевірки підключення…")}</p>}
          {visibleFailure && <p className="text-amber-900">{modelFailureMessage(visibleFailure, english)}</p>}
          {visibleResult === "ok" ? <>
            {(testing || visibleFailure || offline) && <p className="text-stone-500 text-xs">{label("Previous confirmed observation for these settings:", "Попереднє підтверджене спостереження для цих налаштувань:")}</p>}
            <p className="font-semibold text-emerald-800">{label("Primary model returned the required JSON. This is not a quality score.", "Основна модель повернула потрібний JSON. Це не оцінка якості.")}</p>
            <ModelTestElapsed elapsed={result?.elapsed} english={english} />
          </> : !testing && !visibleFailure && <p className="text-stone-600">{label("Current settings are untested.", "Поточні налаштування не перевірено.")}</p>}
        </div>
      </div>
      <ModelBenchmark draft={draft} revision={revision} valid={valid} english={english} offline={offline} />
      {warnings.length > 0 && <ul className="space-y-1 text-sm text-amber-900">{warnings.map((warning, index) => <li key={index}>• {warning}</li>)}</ul>}
      <div className="rounded-lg bg-white p-3 text-sm">
        <h4 className="font-semibold">{label("Mentor retry order", "Порядок моделей наставника")}</h4>
        {check.chain.length > 0 ? <ol className="mt-2 list-decimal space-y-1 pl-5">{check.chain.map((model, index) => <li key={index} className="break-all"><span className="font-mono text-xs">{model}</span> <span className="text-stone-500">· {index === 0 ? label("Primary", "Основна") : label("Fallback", "Резервна")}</span></li>)}</ol> : <p className="mt-2 text-stone-500">{label("Choose a primary model.", "Обери основну модель.")}</p>}
        <p className="mt-3 text-xs leading-relaxed text-stone-500">{label("Evidence grading uses the primary and at most the first fallback. Prefer an alternative model you can actually access. Availability here is not a quality ranking.", "Доказові перевірки використовують основну модель і щонайбільше першу резервну. Обирай альтернативу, до якої маєш доступ. Це не рейтинг якості моделей.")}</p>
      </div>
    </section>
  );
}

function ConnectionUseStatus({ applied, pending, english, onRestore }: {
  applied: ModelDraft;
  pending: boolean;
  english: boolean;
  onRestore: () => void;
}) {
  const label = (en: string, uk: string) => english ? en : uk;
  const check = inspectModelDraft(applied);
  const configured = check.endpointValid && check.modelValid && check.keyValid && check.fallbackValid;
  return (
    <section className="min-w-0 space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3" aria-labelledby="connection-use-status">
      <h3 id="connection-use-status" className="text-sm font-semibold text-stone-900">
        {label("Connection used by this tab", "Підключення, яке використовує ця вкладка")}
      </h3>
      <div role="status" aria-atomic="true" className="space-y-2 text-sm leading-relaxed">
        {configured ? <p className="text-stone-700">
          {label("Required connection fields are applied locally. This is not proof of provider access; see the manual test result below.", "Потрібні поля підключення застосовано локально. Це не підтвердження доступу до провайдера; перевір результат ручного тесту нижче.")}
        </p> : <p className="text-amber-900">
          {!applied.apiKey.trim()
            ? label("No API key is applied in this tab. Enter your provider key and save the connection fields. After reloading or signing in again, enter the key again.", "У цій вкладці не застосовано ключ API. Введи ключ провайдера й збережи поля підключення. Після перезавантаження або повторного входу введи ключ знову.")
            : label("The applied connection fields do not pass the local checklist. Review the fields below and save the corrected settings.", "Застосовані поля підключення не проходять локальну перевірку. Перевір поля нижче й збережи виправлені налаштування.")}
        </p>}
        {!configured && <p className="text-xs text-stone-600">
          {label("You can still use authored lessons and notes without an AI provider key.", "Авторські уроки та нотатки доступні й без ключа AI-провайдера.")}
        </p>}
        {pending && <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
          <p className="font-semibold">{label("Unsaved connection edits", "Незбережені зміни підключення")}</p>
          <p className="mt-1 text-xs">{label("Tests below use the fields in this form. Other learning features still use the last applied settings until you select Save mentor settings.", "Тести нижче використовують поля цієї форми. Інші навчальні функції використовують останні застосовані налаштування, доки не вибереш «Зберегти налаштування наставника».")}</p>
          <p className="mt-1 text-xs">{label("Unsaved edits are kept only while this form is open. Save or restore the fields before leaving. Signing out discards them.", "Незбережені зміни зберігаються лише в цій відкритій формі. Перед виходом збережи або віднови поля. Вихід з облікового запису відкидає ці зміни.")}</p>
        </div>}
      </div>
      {pending && <Button type="button" size="sm" variant="secondary" className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={onRestore}>
        {label("Restore applied fields", "Відновити застосовані поля")}
      </Button>}
    </section>
  );
}

export default function SettingsPage() {
  const { email, sessionEpoch } = useAuthStore();
  const { t, locale } = useTranslation();
  const mentorStore = useMentorStore();
  const storageUnconfirmed = "storageCleanupUnconfirmed" in mentorStore && mentorStore.storageCleanupUnconfirmed === true;
  const sessionOnly = "connectionFieldsSessionOnly" in mentorStore && mentorStore.connectionFieldsSessionOnly === true;
  
  const [mentorSettings, setMentorSettings] = React.useState({
    apiBaseUrl: mentorStore.apiBaseUrl,
    model: mentorStore.model,
    apiKey: mentorStore.apiKey,
    fallbacks: mentorStore.fallbacks,
  });

  const appliedSettings: ModelDraft = {
    apiBaseUrl: mentorStore.apiBaseUrl,
    model: mentorStore.model,
    apiKey: mentorStore.apiKey,
    fallbacks: mentorStore.fallbacks,
  };
  const pendingConnectionEdits = (Object.keys(appliedSettings) as (keyof ModelDraft)[])
    .some(field => mentorSettings[field] !== appliedSettings[field]);

  // Protect only this mounted form and current login generation. Never save
  // the draft on navigation or block authentication/session invalidation.
  React.useLayoutEffect(() => {
    if (!pendingConnectionEdits) return;
    return installNoteNavigationGuard(
      () => isCurrentAuthSession(sessionEpoch),
      () => window.confirm(locale === "en"
        ? "You have unsaved connection edits. Leave and discard them? Select Cancel to stay and save or restore the fields."
        : "Є незбережені зміни підключення. Залишити сторінку та відкинути їх? Натисни «Скасувати», щоб залишитися й зберегти або відновити поля."),
    );
  }, [pendingConnectionEdits, sessionEpoch, locale]);

  const [isSaved, setIsSaved] = React.useState(false);
  const [settingsRevision, setSettingsRevision] = React.useState(0);
  const editSettings = (field: keyof ModelDraft, value: string) => {
    setMentorSettings(previous => ({ ...previous, [field]: value }));
    setSettingsRevision(previous => previous + 1);
    setIsSaved(false);
  };

  const restoreAppliedSettings = () => {
    setMentorSettings(appliedSettings);
    setSettingsRevision(previous => previous + 1);
    setIsSaved(false);
  };

  const handleSaveMentor = (e: React.FormEvent) => {
    e.preventDefault();
    mentorStore.updateSettings(mentorSettings);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <div className="w-full min-w-0 max-w-3xl space-y-8 mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">{t("nav.settings")}</h1>
        <p className="text-stone-600 mt-1">{t("settings.description")}</p>
      </div>

      <Card className="min-w-0 p-3 sm:p-6 space-y-2">
        <LanguageSelector />
        <p className="text-sm text-stone-500">{t("language.hint")}</p>
      </Card>

      <FeedbackReport locale={locale} />

      {/* Account Settings */}
      <section>
        <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2 mb-4">
          <User className="w-5 h-5 text-stone-400" /> {t("settings.account")}
        </h2>
        <Card className="min-w-0 p-3 sm:p-6">
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-stone-500">{t("settings.email")}</p>
              <p className="break-all text-stone-900 font-medium mt-1">{email}</p>
            </div>
          </div>
        </Card>
      </section>

      {/* Mentor Settings */}
      <section>
        <h2 className="text-lg font-semibold text-stone-900 flex items-center gap-2 mb-4">
          <Bot className="w-5 h-5 text-indigo-500" /> {t("settings.mentor")}
        </h2>
        <Card className="min-w-0 p-3 sm:p-6">
          <form onSubmit={handleSaveMentor} className="space-y-5">
            <div className="bg-indigo-50 text-indigo-800 p-4 rounded-lg text-sm mb-6 flex gap-3">
              <Server className="w-5 h-5 shrink-0" />
              <p>
                {t("settings.mentor.description")}
              </p>
            </div>

            <ConnectionUseStatus applied={appliedSettings} pending={pendingConnectionEdits}
              english={locale === "en"} onRestore={restoreAppliedSettings} />

            <Input
              label="API Base URL"
              aria-label="API Base URL"
              value={mentorSettings.apiBaseUrl}
              onChange={(e) => editSettings("apiBaseUrl", e.target.value)}
              placeholder="http://localhost:20128/v1"
            />
            
            <Input
              label={t("settings.model")}
              aria-label={t("settings.model")}
              value={mentorSettings.model}
              onChange={(e) => editSettings("model", e.target.value)}
              placeholder="auto/claude-opus"
            />
            
            <Input
              label={t("settings.key")}
              aria-label={t("settings.key")}
              type="password"
              value={mentorSettings.apiKey}
              onChange={(e) => editSettings("apiKey", e.target.value)}
              placeholder="sk-..."
              helperText={locale === "en"
                ? "Kept only in this active tab’s memory. Re-enter after reloading or signing out; the key is not saved to browser storage."
                : "Зберігається лише в пам’яті цієї активної вкладки. Після перезавантаження або виходу введи ключ знову; він не зберігається у сховищі браузера."}
            />

            <Input
              label={t("settings.fallbacks")}
              aria-label={t("settings.fallbacks")}
              value={mentorSettings.fallbacks}
              onChange={(e) => editSettings("fallbacks", e.target.value)}
              placeholder="auto/claude-sonnet,auto/gpt-4o"
            />

            {storageUnconfirmed && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              {locale === "en"
                ? "Browser storage access or legacy-key cleanup could not be confirmed. No legacy key was imported. Retry saving when storage is available; if you previously saved a key, review this site’s stored mentor settings."
                : "Не вдалося підтвердити доступ до сховища браузера чи очищення старого ключа. Старий ключ не імпортовано. Повтори збереження, коли сховище доступне; якщо раніше зберігав ключ, перевір збережені налаштування наставника цього сайту."}
            </p>}

            {sessionOnly && <p role="status" className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
              {locale === "en"
                ? "Some connection fields are not recognized as safe for browser persistence. They remain in this active tab only and are cleared on reload or login-session change, along with the key. Re-enter them when needed; restricted fields are excluded from new browser-storage writes."
                : "Деякі поля підключення не розпізнано як безпечні для збереження у браузері. Вони залишаються лише в цій активній вкладці та очищуються після перезавантаження або зміни сеансу входу разом із ключем. Введи їх знову за потреби; обмежені поля не включаються до нових записів у сховище браузера."}
            </p>}

            <ModelReadiness draft={mentorSettings} english={locale === "en"} revision={settingsRevision} />

            <div className="pt-4 flex flex-wrap items-center gap-4 border-t border-stone-100">
              <Button type="submit" className="h-auto min-h-11 max-w-full whitespace-normal py-2">
                <Save className="w-4 h-4 mr-2" />
                {t("settings.save")}
              </Button>
              <span role="status" className={`text-sm font-medium ${storageUnconfirmed ? "text-amber-900" : "text-emerald-600"}`}>
                {isSaved ? (storageUnconfirmed
                  ? (locale === "en" ? "Applied in this tab; browser storage not confirmed." : "Застосовано у цій вкладці; збереження у браузері не підтверджено.")
                  : sessionOnly
                    ? (locale === "en" ? "Recognized settings saved; key and restricted fields are tab-only." : "Розпізнані налаштування збережено; ключ і обмежені поля лише у цій вкладці.")
                    : (locale === "en" ? "Model settings saved; key kept only for this tab." : "Налаштування моделі збережено; ключ лише у цій вкладці.")) : ""}
              </span>
            </div>
          </form>
        </Card>
      </section>
    </div>
  );
}
