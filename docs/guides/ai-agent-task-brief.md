# Give an AI coding agent a task it can actually finish

[English](#english) · [Українською](#українською)

## English

Start a project with a short working agreement, not a huge prompt about being
a senior engineer. Then give the agent one user outcome at a time. This works
with any coding assistant; the files, checks and limits come from your project.

### 1. Leave standing instructions in the repository

Read the existing instructions with your agent before adding new ones. Save
stable conventions in your project's `AGENTS.md` (or the instruction file the
tool actually reads); keep temporary work in the task brief.

Copy and adapt:

```text
Project map: [entry point, main folders, where tests live]
Local checks: [real commands from the project]
Use existing conventions and dependencies.
Keep changes within the assigned paths; preserve unrelated work.
Ask before schema migrations, new dependencies or external actions.
Use synthetic inputs; never read/share secrets or real customer data for this task.
Report exactly what you ran, its result, and what you could not verify.
```

For an actual example, see Career Path's [AGENTS.md](../../AGENTS.md) and the
[Engineering habits module](../../apps/api/app/content/modules/engineering-habits.yaml).
A working agreement is not a security boundary: configure the tool's file,
command and network permissions separately.

### 2. Copy this brief for every task

```text
Outcome (for the user):
Starting point: [branch + commit, or a named snapshot]
Allowed files:
Out of scope:
Acceptance: [inputs and observable expected results]
Verification: [commands and manual checks]
Deliverable: [small diff/commit + handoff]
Stop and ask if: [ambiguous requirement, inaccessible check, conflicting change]
```

Ask the agent to restate acceptance and identify unknowns before editing.
If two agents work at once, reserve non-overlapping paths from the same
baseline. Use separate branches; integrate one small coherent commit at a
time. If paths overlap, stop and coordinate rather than overwrite a colleague.

**Worked example — hypothetical task in your training repository, not a Career
Path feature or a report of completed work:**

```text
Outcome: reject blank note titles at the existing validation function.
Starting point: [fill in your actual base commit]
Allowed files: note_title.py, tests/test_note_title.py
Out of scope: UI, storage, dependencies, other validation rules.
Acceptance for normalize_title:
  "  My notes  "  -> "My notes"
  "A  B"          -> "A  B" (keep internal spaces)
  "   "           -> ValueError (blank title)
Verification: python -m pytest tests/test_note_title.py
Deliverable: one small commit implementing the three cases and their tests.
Stop if normalize_title does not exist or has a different caller contract.
```

These are expected results, not claims of passing tests. Start with synthetic
inputs; use this brief only after confirming the named paths, function and test
runner exist in your own repository.

### 3. Insist on a handoff you can verify

Ask for this compact receipt:

```text
Branch + commit:
Changed files, and why:
Acceptance case | command/input | actual output or Not run
Remaining uncertainty / blocked check:
Next action:
```

Open the diff and check that changes stay inside the agreed scope. Run the
same checks yourself on the delivered commit; match outputs, not confidence.
If a check cannot run, keep it marked **Not run**, rather than passing it based
on a written claim. Do not paste credentials, private source, proprietary
logs or learner answers into an unapproved AI service; create a synthetic
reproduction. A verified change is useful portfolio evidence, but it is not
proof that you mastered every skill involved. Try the
[bug-fix-to-interview exercise](ai-assisted-job-ready-workflow.md) (Ukrainian)
next to practise explaining your own contribution.

## Українською

Починайте проєкт з коротких правил роботи, а не з величезного промпта про
«сеньйора». Далі доручайте асистенту один результат для користувача за раз.
Модель може бути будь-якою; файли, перевірки та обмеження визначає ваш проєкт.

### 1. Збережіть постійні правила в репозиторії

Спочатку звірте чинні правила з асистентом. Сталі домовленості запишіть у
`AGENTS.md` вашого проєкту (або файл інструкцій, який реально читає
інструмент), а деталі конкретної роботи залиште в описі задачі.

Скопіюйте та адаптуйте:

```text
Карта проєкту: [точка входу, основні папки, де розміщені тести]
Локальні перевірки: [реальні команди проєкту]
Дотримуйся наявних угод і використовуй наявні залежності.
Змінюй лише погоджені файли; зберігай чужі зміни.
Перед міграціями, новими залежностями й зовнішніми діями запитуй дозвіл.
Використовуй вигадані дані; не читай і не передавай секрети чи реальні дані клієнтів для цієї задачі.
Покажи фактичні запуски, результати й неперевірені пункти.
```

Реальний приклад: [AGENTS.md Career Path](../../AGENTS.md) і модуль
[«Інженерні звички»](../../apps/api/app/content/modules/engineering-habits.yaml).
Текст інструкцій не є технічним захистом: окремо налаштуйте права доступу
інструмента до файлів, команд і мережі.

### 2. Копіюйте цей опис для кожної задачі

```text
Результат для користувача:
Вихідна точка: [гілка + коміт або назва знімка]
Дозволені файли:
Поза межами задачі:
Критерії приймання: [вхідні дані та очікуваний видимий результат]
Перевірка: [команди й ручні кроки]
Результат роботи: [малий diff/коміт + опис для передачі]
Зупинись і запитай, якщо: [неясна вимога, недоступна перевірка, конфлікт змін]
```

Перед редагуванням попросіть асистента своїми словами повторити критерії
та назвати невідоме. Якщо працюють два агенти, розподіліть між ними файли,
що не перетинаються, від однієї вихідної версії. Використовуйте окремі гілки,
інтегруйте послідовно малими цілісними комітами. При перетині файлів спочатку
узгодьте зміни, а не перезаписуйте чужу роботу.

**Приклад — умовна задача у вашому навчальному репозиторії, а не функція
Career Path чи звіт про виконану роботу:**

```text
Результат: відхиляти порожні заголовки нотаток на рівні наявної функції валідації.
Вихідна точка: [вкажіть справжній базовий коміт]
Файли: note_title.py, tests/test_note_title.py
Поза межами: UI, збереження даних, залежності, інші правила валідації.
Критерії для normalize_title:
  "  Мої нотатки  " -> "Мої нотатки"
  "А  Б"           -> "А  Б" (зберегти внутрішні пробіли)
  "   "            -> ValueError (порожній заголовок)
Перевірка: python -m pytest tests/test_note_title.py
Результат: один невеликий коміт із цими трьома випадками та їхніми тестами.
Зупинись, якщо normalize_title не існує або має інший контракт виклику.
```

Це очікувані результати, а не твердження, що тести пройдено. Спочатку
перевірте, що функція, файли й runner існують у вашому репозиторії. Для
прикладів використовуйте вигадані вхідні дані.

### 3. Приймайте роботу за доказами

Попросіть короткий звіт:

```text
Гілка + коміт:
Змінені файли та причини:
Критерій | команда/вхід | фактичний вивід або Не запускалось
Що досі невідомо / яка перевірка заблокована:
Наступний крок:
```

Перегляньте diff: чи всі зміни в погоджених межах? Виконайте ті самі перевірки
на отриманому коміті й порівняйте фактичні результати. Недоступна перевірка
залишається **«Не запускалось»**, навіть якщо асистент упевнено запевняє, що все
працює. Не передавайте ключі, приватний код, службові логи чи відповіді учнів
несхваленому AI-сервісу; відтворіть проблему на вигаданих даних. Перевірена
зміна корисна для портфоліо, але не доводить опанування всіх навичок. Далі
спробуйте [вправу від бага до співбесіди](ai-assisted-job-ready-workflow.md),
щоб навчитися пояснювати власний внесок.
