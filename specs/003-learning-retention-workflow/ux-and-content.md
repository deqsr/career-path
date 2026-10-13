# UX и редактура учебных заданий

Это дизайн для ревью, без реализации экрана. Основной UI — украинский, существующая светлая тема. Ученик видит действие и предмет, а не EF, коэффициенты памяти или методические слоганы.

## Daily flow

1. Вход: «Повторення · 10 хв / 15 хв». Видны доступный объём, «Почати» либо «Продовжити», следующая дата и отдельная «Практика за темою». Backlog показан нейтрально, не как обязательная зачистка.
2. Один вопрос: имя темы/урока, причина включения, prompt, формат ответа, input соответствующего типа. Нет эталона/полного конспекта рядом с вопросом.
3. Действия: «Перевірити», «Не пам'ятаю», «Пропустити», подсказка. Для quiz сначала выбор, затем явная отправка; случайный клик не раскрывает ответ. Для code — отдельные «Запустити» и «Перевірити».
4. Feedback: ваш ответ, что верно/упущено, короткое правило, один пример, «Пояснити докладніше» и ссылка на конкретный шаг. Effort optional. AI outage честно предлагает критерии для self-check. Ошибка проверки не называется ошибкой ученика.
5. «Далі»: server next_step. Остановка сохраняет маршрут; reload возвращает input/feedback. Retry counters не увеличивают знаменатель основного прогресса.
6. Итог: unique completed, independent verified, assisted/self-check, deferred/pending. Отдельно next date и optional practice. Pending XP не показывается как уже выданный.

Shortcuts: Ctrl+Enter отправляет только при валидном input; focus в CodeMirror не запускает page shortcut; Space не раскрывает без попытки. Semantic labels, visible focus, live region на feedback/errors. На 360 px input/feedback не требуют горизонтального scroll всего page, длинный code имеет свой scroll. «Ошибка загрузки» с retry отличается от «Сегодня всё готово».

## Pilot content matrix (рекомендуемые цели)

| Урок | Цели | Примеры действий | Предпосылки |
| --- | --- | --- | --- |
| 1: variables/types/arithmetic | print sep/end; assignment/types; explicit conversion; // и % | вывести статус с exact output; объяснить str→int; предсказать деление/остаток | Только урок1; без def/loops |
| 2: strings | indexing; slicing; methods/immutable result; substring search | предсказать срез; исправить ожидание изменения строки; нормализовать метку | Уроки1–2 |
| 3: bool/conditions | comparisons; and/or; truthiness; if branch boundaries | вывести выбранную ветку; исправить >= boundary; разобрать false условие | Уроки1–3 |

Матрица — не опубликованный банк; реализатор проверяет источники каждого objective, пишет 2 items/цель и ≥1 alternate variant для пилотных слабых мест. Публикуемый lesson требует минимум 3 цели, максимум5, по2 items, все source refs/rubrics/tests. Python Core4–19 и остальные72 — такие же редакторские задачи, не общие «ментальные модели».

## Полный пример для первого урока

Prompt: «Який точний текст надрукує цей виклик?». Формат — строка вывода.

```python
print('API', 8080, sep=':', end='!')
```

Expected: `API:8080!`; newline отсутствует. Criterion `separator`: colon между аргументами; `ending`: ! без default newline. Ошибка `API 8080!` → «sep замінює розділювач між значеннями». Вариант transfer: написать такой же статус с другими аргументами/разделителем. Правильное решение проверяется выводом, не текстом программы. Assistance после подсказки явно отмечается. Вопрос не спрашивает устройство CPython, которое здесь не изучалось.

## Пример short_answer и рубрики после урока5

Вопрос: «Чому append через друге ім'я змінює початковий список після other=original? Відповідь у 1–2 реченнях».
Required C1: присваивание связывает оба имени с одним list object. Required C2: append мутирует этот объект, не создаёт копию. Не требуются слова «адреса пам'яті» буквально. «Тому що Python передає все за посиланням» без объяснения общей list identity — partial/incorrect по missing criteria. Другие корректные формулировки принимаются. В reference не утверждается, что tuple с mutable element всегда hashable.

## Пример практики

`delivery_price(zone, weight_kg)` требует lessons с if/functions и валидацией, не открывается после урока1. Base={1:50,2:80,3:120}; surcharge=max(0,weight-5)×20; round result2; invalid zone/negative weight→ValueError. Examples `(2,7.5)=130.0`, `(1,5)=50.0`, `(3,0)=120.0`. Tests включают boundary5, fractional6.25, invalid zone4, negative; reference и другая корректная реализация проходят. Название не обещает TTL или parsing version, если условие не реализует их.

## Notes flow

Сначала сохранение выбранного текста. «Створити питання» показывает 1–5 drafts; каждый: source excerpt, question, answer, criteria, edit/delete/publish. Manual question доступен без AI. Изменённый/удалённый source приостанавливает вопрос. Personal-source badge объясняет, что проверяется соответствие заметке, а её научная правильность не гарантируется. Никакой автоматической публикации или +15XP за открытие модального окна.

## Content quality gate

Каждый item должен выдержать: один конкретный навык; известные предпосылки; ответ, независимый от угадывания названия; однозначные единицы/границы; reference source; 1–5 проверяемых criteria; краткий feedback; distractors из реальных ошибок; время/режим; runtime; авторская проверка минимум двух ответов (верный и ошибочный), а code — reference и alternate. Публикация только lesson-complete, versioned. Draft generation allowed как вспомогательная редактура, runtime generation в daily не используется.

## Метрики и пилот

- independent accuracy: первые evaluated attempts без hint/reveal, метод deterministic/ai, correct/число таких попыток; self-check/technical/skip excluded, sample_size shown.
- delayed recall: тот же objective, ≥24 часа после последнего feedback, новый вариант когда доступен, первая independent evaluated attempt; immediate retry excluded. 7/21-day pilot checks фиксируют фактический elapsed, не называют срок магическим.
- transfer: independent correct на авторском новом application item, ранее не виденном учеником; отличие текста без изменения действия не подтверждает перенос.
- assisted/self/pending: отдельные counts, не успех verified; duration только активное время, network waiting отдельно.

Пять сессий владельца: actual minutes, interrupt reason, число непонятных условий, feedback usefulness, ошибки AI/runner, желание повторить завтра. ≥4 сессий внутри бюджета и каждое условие понятно без внешнего пояснения. Все неясные items отправляются на редактуру. Это usability-проверка одного человека; для заявлений сравнительной эффективности нужны отдельные сопоставимые данные.
