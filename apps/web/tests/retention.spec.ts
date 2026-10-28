import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const api = "http://127.0.0.1:8019/api/v1";

async function learner(request: APIRequestContext, page: Page, completeLesson: boolean) {
  const email = `retention-${randomUUID()}@test.invalid`;
  const registered = await request.post(`${api}/auth/register`, {
    data: { email, password: "disposable-test-password" },
  });
  expect(registered.status()).toBe(201);
  const token = (await registered.json()).access_token as string;
  if (completeLesson) {
    const completed = await request.post(`${api}/lessons/lesson-python-core-1/complete`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {},
    });
    expect(completed.ok()).toBeTruthy();
  }
  await page.addInitScript(({ token, email }) => {
    localStorage.setItem("career-path-auth-token", token);
    localStorage.setItem("career-path-auth-email", email);
  }, { token, email });
  return token;
}

test("daily review survives pause and reload with a failed last item", async ({ page, request }) => {
  await learner(request, page, true);
  await page.goto("/reviews");
  await expect(page.getByRole("heading", { name: /Згадайте вивчене/ })).toBeVisible();
  await page.getByRole("button", { name: "Почати · 10 хв" }).click();
  await expect(page.getByText(/0 опрацьовано/)).toBeVisible();
  await page.getByRole("button", { name: "Поки не згадав" }).click();
  await expect(page.getByRole("heading", { name: "Поки не вийшло" })).toBeVisible();
  const nextBox = await page.getByRole("button", { name: "Далі" }).boundingBox();
  const lessonBox = await page.getByRole("link", { name: "Повернутися до уроку" }).boundingBox();
  expect(nextBox).not.toBeNull();
  expect(lessonBox).not.toBeNull();
  expect(nextBox!.x + nextBox!.width <= lessonBox!.x || lessonBox!.x + lessonBox!.width <= nextBox!.x
    || nextBox!.y + nextBox!.height <= lessonBox!.y || lessonBox!.y + lessonBox!.height <= nextBox!.y).toBe(true);
  await page.getByRole("button", { name: "Далі" }).click();
  await expect(page.locator("pre code").first()).toBeVisible();
  await expect(page.locator("pre code").first()).toContainText("print");
  await page.getByRole("button", { name: "Пауза" }).click();
  await expect(page.getByRole("heading", { name: "Сесію призупинено" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Продовжити сесію" }).click();
  await page.getByRole("button", { name: "Поки не згадав" }).click();
  await page.getByRole("button", { name: "Далі" }).click();
  await page.getByRole("button", { name: "Завершити сесію" }).click();
  await expect(page.getByText(/2 різних завдань/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Наступні повторення" })).toBeVisible();
  await expect(page.getByText("Нараховано за цю сесію: +0 XP")).toBeVisible();
  await expect(page.locator("time")).toHaveCount(2);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Згадайте вивчене/ })).toBeVisible();
  await page.getByRole("button", { name: "Переглянути останню сесію та оцінки" }).click();
  await expect(page.getByRole("heading", { name: "Відповіді цієї сесії" })).toBeVisible();
  await page.getByRole("button", { name: /Відповідь 1/ }).click();
  await expect(page.getByRole("heading", { name: "Поки не вийшло" })).toBeVisible();
});

test("choice feedback shows the answer text instead of its internal ID", async ({ page, request }) => {
  await learner(request, page, true);
  await page.goto("/reviews");
  await page.getByRole("button", { name: "Почати · 10 хв" }).click();
  const firstChoice = page.getByRole("radio").first();
  await expect(firstChoice).toBeVisible();
  await expect(page.getByRole("group", { name: "Складність пригадування після відповіді" })).toHaveCount(0);
  const optionText = (await firstChoice.locator("xpath=..").innerText()).trim();
  await firstChoice.check();
  await page.getByRole("button", { name: "Перевірити відповідь" }).click();
  await expect(page.locator("pre").first()).toHaveText(optionText);
  await expect(page.locator("pre").first()).not.toContainText(/pc-\d+-[\w-]+-a-\d+/);
  await expect(page.getByText("Орієнтовне наступне повторення")).toBeVisible();
  await page.getByRole("button", { name: "Легко" }).click();
  await expect(page.getByRole("button", { name: "Легко" })).toHaveAttribute("aria-pressed", "true");
});

test("completed lessons expose a working topic quiz", async ({ page, request }) => {
  await learner(request, page, true);
  await page.goto("/reviews");
  await expect(page.getByRole("heading", { name: "Квізи за пройденими темами" })).toBeVisible();
  await page.getByRole("button", { name: /\d+ у банку · до 10 у квізі/ }).click();
  await expect(page.getByText(/\d+ питань/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Перевірити відповіді" })).toBeVisible();
  await page.getByRole("button", { name: "Перевірити відповіді" }).click();
  await expect(page.getByText(/Результат: 0 з \d+/)).toBeVisible();
  await expect(page.getByText(/Помилка\./).first()).toBeVisible();
});

test("module diagnostic quiz labels new topics and explains skipped answers", async ({ page, request }) => {
  await learner(request, page, false);
  await page.goto("/modules/python-core");
  await expect(page.getByRole("button", { name: "Пройти квіз модуля" })).toBeDisabled();
  await page.getByRole("button", { name: "Діагностичний квіз" }).click();
  await expect(page.getByText(/Діагностика: частина питань/)).toBeVisible();
  await expect(page.getByText(/Нова тема/).first()).toBeVisible();
  await expect(page.locator("code").first()).toBeVisible();
  await page.getByRole("button", { name: "Надіслати відповіді (пропущені = 0)" }).click();
  await expect(page.getByRole("heading", { name: /Результат: 0 із/ })).toBeVisible();
  await expect(page.getByText(/Правильна відповідь:/).first()).toBeVisible();
  await expect(page.getByText(/не відкриває нові теми в повторенні/)).toBeVisible();
});

test("unlearned topics show a clear empty state", async ({ page, request }) => {
  await learner(request, page, false);
  await page.goto("/reviews");
  await expect(page.getByText(/Завершіть перший урок/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Почати · 10 хв" })).toBeDisabled();
});

test("two tabs report a version conflict and preserve the local choice", async ({ page, context, request }) => {
  const token = await learner(request, page, true);
  await page.goto("/reviews");
  await page.getByRole("button", { name: "Почати · 10 хв" }).click();
  const other = await context.newPage();
  await other.addInitScript((value) => {
    localStorage.setItem("career-path-auth-token", value);
    localStorage.setItem("career-path-auth-email", "retention@test.invalid");
  }, token);
  await other.goto("/reviews");
  await other.getByRole("button", { name: "Продовжити сесію" }).click();
  await other.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Поки не згадав" }).click();
  await other.getByRole("button", { name: "Перевірити відповідь" }).click();
  await expect(other.getByText(/Сесія змінилася в іншій вкладці/)).toBeVisible();
  await expect(other.getByText("Локальна відповідь до зміни сесії")).toBeVisible();
  await other.close();
});

test("note title keeps spaces while typing and after autosave", async ({ page, request }) => {
  const token = await learner(request, page, false);
  await page.goto("/notes");
  await page.getByRole("button", { name: "Нова нотатка" }).first().click();
  const title = page.locator("#note-title-input");
  await title.fill("");
  await title.pressSequentially("Нова нотатка по темі");
  await expect(title).toHaveValue("Нова нотатка по темі");
  await expect.poll(async () => {
    const response = await request.get(`${api}/notes`, { headers: { Authorization: `Bearer ${token}` } });
    const body = await response.json();
    return body.notes.some((note: { title: string }) => note.title.endsWith("Нова нотатка по темі"));
  }).toBe(true);
  await page.reload();
  await expect(title).toHaveValue("Нова нотатка по темі");
});

test("note quiz and recall wait for a successful save", async ({ page, request }) => {
  const token = await learner(request, page, false);
  const headers = { Authorization: `Bearer ${token}` };
  const created = await request.post(`${api}/notes`, { headers, data: {
    title: "Нотатка про списки", node_id: "python-core",
    content_markdown: "Список змінюється після виклику append.",
  } });
  expect(created.ok()).toBeTruthy();
  const noteId = (await created.json()).id as string;
  await page.goto("/notes");
  const title = page.locator("#note-title-input");
  await expect(title).toBeVisible();
  await title.fill("Оновлена нотатка про списки");
  await page.route(`**/api/v1/notes/${noteId}`, async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ detail: "unavailable" }) });
    } else {
      await route.continue();
    }
  });
  await page.getByRole("button", { name: "Квіз за всіма нотатками теми" }).click();
  await expect(page.getByText("Нотатку не збережено")).toBeVisible();
  await expect(page.getByText("Active Recall · квіз за нотатками теми")).toHaveCount(0);
  await page.getByRole("button", { name: "Зрозуміло" }).click();
  await page.unroute(`**/api/v1/notes/${noteId}`);
  await page.getByRole("button", { name: "Квіз за всіма нотатками теми" }).click();
  await expect(page.getByText("Active Recall · квіз за нотатками теми")).toBeVisible();
  const saved = await request.get(`${api}/notes`, { headers });
  expect((await saved.json()).notes.some((note: { title: string }) => note.title.includes("Оновлена нотатка про списки"))).toBe(true);
  await page.getByRole("button", { name: "Закрити" }).click();
  await title.fill("Нотатка для активного пригадування");
  await page.getByRole("button", { name: "Власне питання" }).click();
  await expect(page.getByRole("heading", { name: "Питання для активного пригадування" })).toBeVisible();
  const savedForRecall = await request.get(`${api}/notes`, { headers });
  expect((await savedForRecall.json()).notes.some((note: { title: string }) => note.title.includes("Нотатка для активного пригадування"))).toBe(true);
});

test("topic quiz starts by button and shows a question from each linked note", async ({ page, request }) => {
  const token = await learner(request, page, false);
  const headers = { Authorization: `Bearer ${token}` };
  const first = await request.post(`${api}/notes`, { headers, data: {
    title: "Списки", node_id: "python-core", content_markdown: "append змінює наявний список.",
  } });
  const second = await request.post(`${api}/notes`, { headers, data: {
    title: "Словники", node_id: "python-core", content_markdown: "get повертає запасне значення для відсутнього ключа.",
  } });
  expect(first.ok() && second.ok()).toBe(true);
  const firstId = (await first.json()).id as string;
  const secondId = (await second.json()).id as string;
  await page.addInitScript(() => {
    localStorage.setItem("career-path-mentor-settings", JSON.stringify({
      apiBaseUrl: "https://example.com/v1", model: "test-model", apiKey: "test-only-key", fallbacks: "",
    }));
  });
  let generationRequests = 0;
  await page.route("**/api/v1/notes/topic-quiz", async (route) => {
    generationRequests += 1;
    const payload = route.request().postDataJSON();
    expect(payload.node_id).toBe("python-core");
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      questions: [
        { source_note_id: firstId, source_title: "Списки", source_quote: "append змінює наявний список.",
          prompt: "Що змінить append у прикладі?",
          options: ["Наявний список", "Кортеж", "Ключ словника", "Нічого"], correct_index: 0,
          explanation: "append змінює наявний список." },
        { source_note_id: secondId, source_title: "Словники", source_quote: "get повертає запасне значення",
          prompt: "Що дає get для відсутнього ключа?",
          options: ["Помилку", "Запасне значення", "Новий ключ", "Список"], correct_index: 1,
          explanation: "get повертає запасне значення." },
      ], source_count: 2, skipped_empty_count: 0, topic_id: "python-core",
    }) });
  });
  await page.goto("/notes");
  await page.getByRole("button", { name: "Квіз за всіма нотатками теми" }).click();
  expect(generationRequests).toBe(0);
  await page.getByRole("button", { name: "Створити квіз з AI" }).click();
  await expect(page.getByText("Нотатки: 2 · Питання: 2")).toBeVisible();
  await expect(page.getByText("Що змінить append у прикладі?")).toBeVisible();
  await page.getByRole("button", { name: "Наявний список" }).click();
  await expect(page.getByText(/З нотатки: append змінює наявний список/)).toBeVisible();
  await page.getByRole("button", { name: "Наступне питання" }).click();
  await expect(page.getByText("Що дає get для відсутнього ключа?")).toBeVisible();
  expect(generationRequests).toBe(1);
});

test("a reviewed note question enters repetition only after publication", async ({ page, request }) => {
  const token = await learner(request, page, false);
  const headers = { Authorization: `Bearer ${token}` };
  const created = await request.post(`${api}/notes`, { headers, data: {
    title: "Моя нотатка про індекс", content_markdown: "Індекс допомагає знаходити записи за ключем, але уповільнює запис.",
  } });
  expect(created.ok()).toBeTruthy();
  await page.goto("/reviews");
  await expect(page.getByText(/Завершіть перший урок/)).toBeVisible();
  await page.goto("/notes");
  await page.getByRole("button", { name: "Власне питання" }).click();
  await page.getByRole("textbox", { name: "Питання" }).fill("Чому індекс має ціну для запису?");
  await page.getByRole("textbox", { name: "Еталон відповіді" }).fill("Новий запис потребує оновлення індексу.");
  await page.getByRole("textbox", { name: "Що має бути у відповіді?" }).fill("Згадано оновлення індексу");
  await page.getByRole("button", { name: "Додати критерій" }).click();
  await page.getByRole("textbox", { name: "Критерій 2" }).fill("Пояснено ціну запису");
  await page.getByRole("button", { name: "Зберегти чернетку" }).click();
  await expect(page.getByText("Чому індекс має ціну для запису?")).toBeVisible();
  await expect(page.getByText("Індекс допомагає знаходити записи за ключем, але уповільнює запис.").first()).toBeVisible();
  await expect(page.getByText("Пояснено ціну запису")).toBeVisible();
  await page.getByRole("button", { name: "Підтвердити й додати в повторення" }).click();
  await expect(page.getByRole("button", { name: "Так, додати в повторення" })).toBeVisible();
  await page.getByRole("button", { name: "Так, додати в повторення" }).click();
  await expect(page.getByText("Стан: Опубліковано")).toBeVisible();
  await page.goto("/reviews");
  await expect(page.getByText(/1 нових у вивчених уроках/)).toBeVisible();
  await page.getByRole("button", { name: "Почати · 10 хв" }).click();
  await expect(page.getByText("Чому індекс має ціну для запису?")).toBeVisible();
});

test("editing and deleting a note suspend its published recall question", async ({ page, request }) => {
  test.slow();
  const token = await learner(request, page, false);
  const headers = { Authorization: `Bearer ${token}` };
  const source = "Індекс прискорює пошук за ключем, але кожний запис оновлює індекс.";
  const changedSource = "Індекс допомагає пошуку. Новий запис потребує оновлення структури індексу.";
  const question = "Чому індекс може уповільнювати запис?";
  const created = await request.post(`${api}/notes`, { headers, data: {
    title: "Індекс і запис", node_id: "python-core", content_markdown: source,
  } });
  expect(created.ok()).toBeTruthy();
  const noteId = (await created.json()).id as string;

  await page.goto("/notes");
  await page.getByRole("button", { name: "Власне питання" }).click();
  await page.getByRole("textbox", { name: "Питання" }).fill(question);
  await page.getByRole("textbox", { name: "Еталон відповіді" }).fill("Новий запис оновлює індекс.");
  await page.getByRole("textbox", { name: "Що має бути у відповіді?" }).fill("Оновлення індексу");
  await page.getByRole("button", { name: "Зберегти чернетку" }).click();
  await page.getByRole("button", { name: "Підтвердити й додати в повторення" }).click();
  await page.getByRole("button", { name: "Так, додати в повторення" }).click();
  await expect(page.getByText("Стан: Опубліковано")).toBeVisible();
  await page.getByRole("button", { name: "Закрити" }).click();

  const changed = await request.patch(`${api}/notes/${noteId}`, { headers, data: { content_markdown: changedSource } });
  expect(changed.ok()).toBeTruthy();
  await page.reload();
  await page.getByRole("button", { name: "Власне питання" }).click();
  await expect(page.getByText("Стан: Потрібно звірити з нотаткою")).toBeVisible();
  await expect(page.getByRole("button", { name: "Підтвердити й додати в повторення" })).toHaveCount(0);

  await page.getByRole("button", { name: "Редагувати" }).click();
  await page.getByRole("textbox", { name: "Еталон відповіді" }).fill("Оновлення структури індексу потрібне для кожного запису.");
  await page.getByRole("button", { name: "Зберегти чернетку" }).click();
  await expect(page.getByText("Стан: Чернетка")).toBeVisible();
  await page.getByRole("button", { name: "Підтвердити й додати в повторення" }).click();
  await page.getByRole("button", { name: "Так, додати в повторення" }).click();
  await expect(page.getByText("Стан: Опубліковано")).toBeVisible();
  await page.getByRole("button", { name: "Закрити" }).click();

  const started = await request.post(`${api}/retention/sessions`, {
    headers, data: { mode: "daily", budget_seconds: 600 },
  });
  expect(started.status()).toBe(201);
  const activeSession = await started.json();
  expect(JSON.stringify(activeSession)).toContain(question);

  await page.locator('[title="Видалити нотатку"]').click();
  await page.getByRole("button", { name: "Видалити назавжди" }).click();
  await expect(page.getByText("Індекс і запис")).toHaveCount(0);
  const removed = await request.get(`${api}/notes/${noteId}`, { headers });
  expect(removed.status()).toBe(404);
  const home = await request.get(`${api}/retention/home`, { headers });
  expect(home.ok()).toBeTruthy();
  expect(JSON.stringify(await home.json())).not.toContain(question);
  const snapshot = await request.get(`${api}/retention/sessions/${activeSession.id}`, { headers });
  expect(snapshot.ok()).toBeTruthy();
  const snapshotBody = await snapshot.text();
  expect(snapshotBody).not.toContain(question);
  expect(snapshotBody).not.toContain(changedSource);
});

test("module task runner outage is not a failed attempt and a clean run does not check criteria", async ({ page, request }) => {
  test.slow(); // Next dev may compile the task editor on first visit.
  await learner(request, page, false);
  let calls = 0;
  await page.route("**/api/v1/mentor/run-code", async (route) => {
    calls += 1;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(
      calls === 1
        ? { status: "runner_unavailable", stdout: "", stderr: "Sandbox тимчасово недоступний.", exit_code: null }
        : { status: "success", stdout: "ok\n", stderr: "", exit_code: 0 },
    ) });
  });
  await page.goto("/tasks/task-python-core-14");
  const criterion = page.getByText("EmailNotifier та TelegramNotifier наслідують BaseNotifier");
  await expect(criterion).toBeVisible({ timeout: 20_000 });
  await expect(criterion.locator("xpath=..")).not.toHaveClass(/bg-emerald/);

  await page.getByRole("button", { name: "Запустити код" }).click();
  await expect(page.getByText("Sandbox тимчасово недоступний.")).toBeVisible();
  await expect(page.getByText(/Невдалий запуск/)).toHaveCount(0);
  await expect(criterion.locator("xpath=..")).not.toHaveClass(/bg-emerald/);

  await page.getByRole("button", { name: "Запустити код" }).click();
  await expect(page.getByText("Код запущено без помилок.")).toBeVisible();
  await expect(criterion.locator("xpath=..")).not.toHaveClass(/bg-emerald/);
});

test("module task runs code through the local development fallback", async ({ page, request }) => {
  test.slow();
  await learner(request, page, false);
  await page.goto("/tasks/task-python-core-14");
  await expect(page.getByRole("button", { name: "Запустити код" })).toBeVisible();
  await page.getByRole("button", { name: "Запустити код" }).click();
  await expect(page.getByText("Код запущено без помилок.")).toBeVisible();
  await expect(page.getByText("Sandbox тимчасово недоступний.")).toHaveCount(0);
});

test("lesson runner outage does not consume a code attempt", async ({ page, request }) => {
  await learner(request, page, false);
  await page.route("**/api/v1/mentor/run-code", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      status: "runner_unavailable", stdout: "", stderr: "Sandbox тимчасово недоступний.", exit_code: null,
    }) });
  });
  await page.goto("/lessons/lesson-python-core-10");
  const verify = page.getByRole("button", { name: "Перевірити розв'язок" });
  await expect(verify).toBeVisible();
  await expect(page.getByText("Спроби:")).toContainText("0");
  await verify.click();
  await expect(page.getByText("Середовище виконання недоступне. Спробуйте ще раз.")).toBeVisible();
  await expect(page.getByText("Спроби:")).toContainText("0");
  await expect(page.getByText("Тести не пройдено")).toHaveCount(0);
});

test("lesson 10 can pass its code checks without the sandbox container in local development", async ({ page, request }) => {
  test.slow();
  await learner(request, page, false);
  await page.goto("/lessons/lesson-python-core-10");
  await page.locator("#micro-task-editor textarea").fill(
    "def safe_divide(a, b):\n" +
    "    try:\n" +
    "        return a / b\n" +
    "    except ZeroDivisionError:\n" +
    "        return None\n\n" +
    "res = safe_divide(10, 0)\n" +
    "print(res)",
  );
  await page.getByRole("button", { name: "Перевірити розв'язок" }).click();
  await expect(page.getByText("Усі тести пройдено успішно!")).toBeVisible();
  await expect(page.getByText("Перевірку пройдено")).toBeVisible();
});

test("practice runner outage keeps the code step and progress intact", async ({ page, request }) => {
  test.slow(); // The isolated API and code editor can take longer on a cold Windows filesystem.
  const token = await learner(request, page, false);
  const headers = { Authorization: `Bearer ${token}` };
  for (const number of [1, 2]) {
    const completed = await request.post(`${api}/lessons/lesson-python-core-${number}/complete`, { headers, data: {} });
    expect(completed.ok()).toBeTruthy();
  }
  const first = await request.post(`${api}/retention/sessions`, {
    headers, data: { mode: "practice", objective_id: "pc-2-format", limit: 1 },
  });
  expect(first.status()).toBe(201);
  const firstSnapshot = await first.json();
  expect(firstSnapshot.next_step.kind).toBe("predict_output");
  const skipped = await request.post(`${api}/retention/sessions/${firstSnapshot.id}/steps/${firstSnapshot.next_step.id}/attempts`, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { expected_version: firstSnapshot.version, attempt_kind: "skip", active_duration_seconds: 0 },
  });
  expect(skipped.ok()).toBeTruthy();
  const afterSkip = (await skipped.json()).snapshot;
  const finished = await request.patch(`${api}/retention/sessions/${afterSkip.id}`, {
    headers, data: { action: "finish", expected_version: afterSkip.version },
  });
  expect(finished.ok()).toBeTruthy();
  const second = await request.post(`${api}/retention/sessions`, {
    headers, data: { mode: "practice", objective_id: "pc-2-format", limit: 1 },
  });
  expect(second.status()).toBe(201);
  const codeSnapshot = await second.json();
  expect(codeSnapshot.next_step.kind).toBe("code");
  expect(codeSnapshot.next_step.prompt_markdown).not.toBe(firstSnapshot.next_step.prompt_markdown);

  await page.goto("/reviews");
  await page.getByRole("button", { name: "Продовжити практику" }).click();
  await expect(page.getByRole("button", { name: "Пробний запуск" })).toBeVisible();
  await page.getByRole("button", { name: "Пробний запуск" }).click();
  await expect(page.getByText("Середовище виконання тимчасово недоступне. Спробуйте ще раз.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("runner_unavailable")).toHaveCount(0);
  await expect(page.getByText("0 опрацьовано")).toBeVisible();
  const unchanged = await request.get(`${api}/retention/sessions/${codeSnapshot.id}`, { headers });
  expect(unchanged.ok()).toBeTruthy();
  expect((await unchanged.json()).version).toBe(codeSnapshot.version);
});
