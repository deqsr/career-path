export type Surface = { id: string; label: string; detail: string; inspect: boolean; why: string };
export type ImpactDecision = {
  prompt: string;
  correctId: string;
  options: { id: string; label: string; why: string }[];
};
export type ImpactCase = { id: string; title: string; request: string; flow: string[]; constraint: string; surfaces: Surface[]; decision?: ImpactDecision };
export const cases: Record<"en" | "uk", ImpactCase[]> = {
en: [
{ id:"title", title:"Raise a project title limit", request:"Permit titles up to 120 characters instead of 80.", flow:["Editor: max 80","API validates ≤80","Storage column: max 80"], constraint:"A separate scheduler never reads titles.", surfaces:[
{id:"editor",label:"Editor",detail:"Input limit and visible errors",inspect:true,why:"The old limit may block valid 81–120 character titles before API."},
{id:"api",label:"API validation",detail:"Request contract",inspect:true,why:"The old contract would reject the newly allowed range."},
{id:"storage",label:"Storage constraints",detail:"Column and existing records",inspect:true,why:"Check schema and safe migration; longer titles must not be rejected or truncated."},
{id:"tests",label:"Acceptance checks",detail:"80, 81, 120, 121 and old records",inspect:true,why:"These distinguish the changed boundary and preserve compatibility."},
{id:"scheduler",label:"Progress scheduler",detail:"No title dependency in this example",inspect:false,why:"No demonstrated reason to edit it. Confirm actual dependencies in real work."}]},
{ id:"money", title:"Localize display format only", request:"Display 1250 integer cents as 12,50 for a decimal-comma locale.", flow:["Storage: integer cents","API returns total_cents = 1250","UI formats cents"], constraint:"Stored amount, numeric API contract and payment calculation stay unchanged.", surfaces:[
{id:"ui",label:"UI formatter",detail:"Localized presentation",inspect:true,why:"This is the requested change; verify display without changing the amount."},
{id:"api",label:"API boundary",detail:"Still returns integer cents",inspect:true,why:"Confirm the unchanged contract; no API edit is required."},
{id:"payment",label:"Payment calculation",detail:"Still consumes integer cents",inspect:true,why:"Check the display string never enters calculation. No calculation edit is requested."},
{id:"tests",label:"Display/regression checks",detail:"Comma, zero and exact integer amount",inspect:true,why:"Verify format and unchanged numeric meaning."},
{id:"storage",label:"Database schema",detail:"Integer cents stay integer",inspect:false,why:"No schema migration follows from this request. Check that the diff did not introduce one."}]},
{
  id: "agent-conflict",
  title: "Two agents, one ambiguous status change",
  request: "The request says “show Completed instead of Done.” Agent A proposes renaming the public JSON field done to completed. Agent B proposes changing only the dashboard label while keeping the existing done field.",
  flow: ["Storage: done boolean", "Public API: { done: true }", "Both consumers read done: dashboard filter + export"],
  constraint: "No breaking API change or storage migration has been approved. The product owner has not clarified whether the request is about a visible label or a public data field.",
  surfaces: [
    { id: "requirement", label: "Requirement clarification", detail: "Visible wording versus public contract", inspect: true, why: "Ask the owner which change is intended and write an acceptance criterion. Do not silently choose the broader interpretation." },
    { id: "contract", label: "Shared API contract and its consumers", detail: "Dashboard and export both read done", inspect: true, why: "Agent A's field rename conflicts with the existing consumers. Preserve the public contract until an explicit migration is agreed." },
    { id: "dashboard", label: "Dashboard label and filter", detail: "Agent B changes the display, not the field", inspect: true, why: "A label-only change may satisfy the request, but check that both true and false still produce the correct filter behavior." },
    { id: "integration", label: "Combined patch and work ownership", detail: "Two agents make decisions about one boundary", inspect: true, why: "Different files can still conflict through a shared interface. Resolve the intended contract with one owner and review the combined change, not only individual diffs." },
    { id: "tests", label: "Acceptance and compatibility checks", detail: "Agreed wording; existing JSON and export behavior", inspect: true, why: "After clarification, verify the agreed label/filter and that existing consumers still receive the documented field. A proposed check is not a test result." },
    { id: "storage", label: "Database schema migration", detail: "Storage representation is not in the approved change", inspect: false, why: "No schema migration is justified by the stated request. Verify the actual combined diff stays within agreed scope." },
  ],
  decision: {
    prompt: "What should the coordinator do before accepting these proposals?",
    correctId: "clarify",
    options: [
      { id: "merge", label: "Accept both patches independently because they edit different files.", why: "Independent file edits do not prove interface compatibility: the dashboard and export client still expect done." },
      { id: "clarify", label: "Pause, clarify the intended change, reconcile the shared contract with one owner, then verify the combined result.", why: "This respects the uncertain requirement and the unapproved breaking change constraint. Confirm the contract and observable acceptance checks before delegating compatible work." },
      { id: "rename", label: "Rename the field in storage, API and clients to make the proposals consistent.", why: "This expands the change without approval and may break existing clients. A broad rename is not a substitute for clarification." },
    ],
  },
}
],
uk: [
{ id:"title", title:"Збільшення ліміту назви проєкту", request:"Дозволити назви до 120 символів замість 80.", flow:["Редактор: до 80","API перевіряє ≤80","Поле сховища: до 80"], constraint:"Окремий планувальник ніколи не читає назви.", surfaces:[
{id:"editor",label:"Редактор",detail:"Ліміт вводу й видимі помилки",inspect:true,why:"Старий ліміт може блокувати коректні назви 81–120 символів ще до API."},
{id:"api",label:"Перевірка API",detail:"Контракт запиту",inspect:true,why:"Старий контракт відхилить новий дозволений діапазон."},
{id:"storage",label:"Обмеження сховища",detail:"Поле й наявні записи",inspect:true,why:"Перевірте схему та безпечну міграцію; довші назви не мають відхилятися чи обрізатися."},
{id:"tests",label:"Приймальні перевірки",detail:"80, 81, 120, 121 і старі записи",inspect:true,why:"Вони перевіряють змінену межу й сумісність."},
{id:"scheduler",label:"Планувальник прогресу",detail:"Не залежить від назв у прикладі",inspect:false,why:"Немає доведеної причини його змінювати. У реальній роботі перевірте залежності."}]},
{ id:"money", title:"Локалізація лише формату відображення", request:"Показувати 1250 цілих копійок як 12,50 у локалі з десятковою комою.", flow:["Сховище: цілі копійки","API повертає total_cents = 1250","UI форматує копійки"], constraint:"Збережена сума, числовий контракт API та розрахунок оплати незмінні.", surfaces:[
{id:"ui",label:"Форматер UI",detail:"Локалізоване відображення",inspect:true,why:"Це потрібна зміна; перевірте відображення без зміни суми."},
{id:"api",label:"Межа API",detail:"Досі повертає цілі копійки",inspect:true,why:"Підтвердьте незмінний контракт; правка API не потрібна."},
{id:"payment",label:"Розрахунок оплати",detail:"Досі приймає цілі копійки",inspect:true,why:"Перевірте, що форматований рядок не потрапляє до розрахунку. Правка розрахунку не потрібна."},
{id:"tests",label:"Перевірки відображення й регресії",detail:"Кома, нуль і точна ціла сума",inspect:true,why:"Перевірте формат і незмінний числовий зміст."},
{id:"storage",label:"Схема бази",detail:"Цілі копійки лишаються цілими",inspect:false,why:"Міграція схеми не випливає з вимоги. Переконайтеся, що diff її не додає."}]},
{
  id: "agent-conflict",
  title: "Два агенти й одна неоднозначна зміна статусу",
  request: "У запиті написано «показувати Completed замість Done». Агент A пропонує перейменувати публічне поле JSON done на completed. Агент B пропонує змінити лише підпис на панелі, залишивши поле done.",
  flow: ["Сховище: логічне поле done", "Публічний API: { done: true }", "Обидва споживачі читають done: фільтр панелі й експорт"],
  constraint: "Несумісну зміну API чи міграцію сховища не погоджено. Власник продукту ще не уточнив, чи йдеться про видимий підпис, чи про публічне поле даних.",
  surfaces: [
    { id: "requirement", label: "Уточнення вимоги", detail: "Видимий підпис чи публічний контракт", inspect: true, why: "Уточніть у власника бажану зміну й запишіть критерій приймання. Не обирайте ширше трактування мовчки." },
    { id: "contract", label: "Спільний контракт API та його споживачі", detail: "Панель і експорт читають done", inspect: true, why: "Перейменування поля агентом A суперечить очікуванням наявних споживачів. Зберігайте публічний контракт, доки явно не погоджено міграцію." },
    { id: "dashboard", label: "Підпис і фільтр панелі", detail: "Агент B змінює відображення, а не поле", inspect: true, why: "Зміни лише підпису може бути достатньо, але перевірте правильну поведінку фільтра для true і false." },
    { id: "integration", label: "Спільна зміна й відповідальний за роботу", detail: "Два агенти ухвалюють рішення про одну межу", inspect: true, why: "Навіть різні файли можуть конфліктувати через спільний інтерфейс. Узгодьте контракт з одним відповідальним і перевірте спільну зміну, а не лише окремі diff." },
    { id: "tests", label: "Приймальні перевірки й сумісність", detail: "Погоджений підпис, чинний JSON та експорт", inspect: true, why: "Після уточнення перевірте погоджений підпис і фільтр, а також отримання документованого поля чинними споживачами. Запропонована перевірка не є результатом тесту." },
    { id: "storage", label: "Міграція схеми бази даних", detail: "Подання у сховищі не входить до погодженої зміни", inspect: false, why: "З описаної вимоги не випливає міграція схеми. Переконайтеся, що фактичний спільний diff не виходить за погоджені межі." },
  ],
  decision: {
    prompt: "Що має зробити координатор перед прийняттям цих пропозицій?",
    correctId: "clarify",
    options: [
      { id: "merge", label: "Прийняти обидві зміни окремо, бо вони редагують різні файли.", why: "Окремі правки файлів не доводять сумісності інтерфейсів: панель і клієнт експорту досі очікують done." },
      { id: "clarify", label: "Зупинитися, уточнити бажану зміну, узгодити спільний контракт з одним відповідальним і тоді перевірити спільний результат.", why: "Це враховує неоднозначну вимогу та відсутність погодження несумісної зміни. Підтвердьте контракт і спостережувані критерії приймання перед делегуванням сумісної роботи." },
      { id: "rename", label: "Перейменувати поле у сховищі, API й клієнтах, щоб пропозиції стали узгодженими.", why: "Це розширює зміни без погодження й може зламати наявних клієнтів. Широке перейменування не замінює уточнення." },
    ],
  },
}
]
};
export function surfaceFeedback(surface: Surface, selected: boolean): "included" | "missed" | "unnecessary" | "excluded" {
  return surface.inspect ? (selected ? "included" : "missed") : (selected ? "unnecessary" : "excluded");
}
