export type Surface = { id: string; label: string; detail: string; inspect: boolean; why: string };
export type ImpactCase = { id: string; title: string; request: string; flow: string[]; constraint: string; surfaces: Surface[] };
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
{id:"storage",label:"Database schema",detail:"Integer cents stay integer",inspect:false,why:"No schema migration follows from this request. Check that the diff did not introduce one."}]}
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
{id:"storage",label:"Схема бази",detail:"Цілі копійки лишаються цілими",inspect:false,why:"Міграція схеми не випливає з вимоги. Переконайтеся, що diff її не додає."}]}
]
};
export function surfaceFeedback(surface: Surface, selected: boolean): "included" | "missed" | "unnecessary" | "excluded" {
  return surface.inspect ? (selected ? "included" : "missed") : (selected ? "unnecessary" : "excluded");
}
