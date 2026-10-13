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
  const optionText = (await firstChoice.locator("xpath=..").innerText()).trim();
  await firstChoice.check();
  await page.getByRole("button", { name: "Перевірити відповідь" }).click();
  await expect(page.locator("pre").first()).toHaveText(optionText);
  await expect(page.locator("pre").first()).not.toContainText(/pc-\d+-[\w-]+-a-\d+/);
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
  await page.getByRole("button", { name: "Зберегти чернетку" }).click();
  await expect(page.getByText("Чому індекс має ціну для запису?")).toBeVisible();
  await page.getByRole("button", { name: "Підтвердити й додати в повторення" }).click();
  await page.goto("/reviews");
  await expect(page.getByText(/1 нових у вивчених уроках/)).toBeVisible();
  await page.getByRole("button", { name: "Почати · 10 хв" }).click();
  await expect(page.getByText("Чому індекс має ціну для запису?")).toBeVisible();
});

test("module task runner outage is not a failed attempt and a clean run does not check criteria", async ({ page, request }) => {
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
  await expect(criterion).toBeVisible();
  await expect(criterion.locator("xpath=..")).not.toHaveClass(/bg-emerald/);

  await page.getByRole("button", { name: "Запустити код" }).click();
  await expect(page.getByText("Sandbox тимчасово недоступний.")).toBeVisible();
  await expect(page.getByText(/Невдалий запуск/)).toHaveCount(0);
  await expect(criterion.locator("xpath=..")).not.toHaveClass(/bg-emerald/);

  await page.getByRole("button", { name: "Запустити код" }).click();
  await expect(page.getByText("Код запущено без помилок.")).toBeVisible();
  await expect(criterion.locator("xpath=..")).not.toHaveClass(/bg-emerald/);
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
