import { expect, test } from "@playwright/test";

const email = "auth-hydration-fixture@example.invalid";
const password = "synthetic-fixture-only-password";

for (const route of ["login", "register"] as const) {
  test.describe(`${route} before hydration`, () => {
    test.use({ javaScriptEnabled: false });

    test("native credential form is inert and cannot serialize credentials", async ({ page }) => {
      let attemptedSubmission = false;
      await page.route(`**/${route}**`, async request => {
        const req = request.request();
        if (req.method() !== "GET" || new URL(req.url()).searchParams.has("email") || new URL(req.url()).searchParams.has("password")) {
          attemptedSubmission = true;
          await request.abort();
        } else {
          await request.continue();
        }
      });

      await page.goto(`/${route}`, { waitUntil: "domcontentloaded" });
      const form = page.locator("form");
      const emailInput = form.locator('input[type="email"]');
      const passwordInput = form.locator('input[type="password"]');
      await expect(emailInput).toBeDisabled();
      await expect(passwordInput).toBeDisabled();
      await expect(form.locator("button:not(:disabled)")).toHaveCount(0);
      await expect(form).toHaveAttribute("method", "post");
      await expect(form.locator("input[name]")).toHaveCount(0);
      // Defense in depth: even a value inserted by external autofill must not
      // form part of a browser-native submission, independently of readiness.
      expect(await form.evaluate((element, values) => {
        const inputs = Array.from(element.querySelectorAll("input"));
        inputs.forEach((input, i) => { input.value = values[i]; input.disabled = false; });
        const empty = Array.from(new FormData(element as HTMLFormElement)).length === 0;
        inputs.forEach(input => { input.disabled = true; input.value = ""; });
        return empty;
      }, [email, password])).toBe(true);
      await passwordInput.focus();
      await page.keyboard.press("Enter");
      await form.locator('button[type="submit"]').click({ force: true });
      await expect(page).toHaveURL(new RegExp(`/${route}$`));
      expect(attemptedSubmission).toBe(false);
    });
  });

  test(`${route} after hydration uses only the intended API POST`, async ({ page, baseURL }) => {
    let submissions = 0;
    let correctBody = true;
    let unexpectedNavigation = false;
    await page.addInitScript(() => localStorage.setItem("career-path-locale", "en"));
    await page.route(`**/${route}**`, async request => {
      const req = request.request();
      const url = new URL(req.url());
      if (req.isNavigationRequest() && (req.method() !== "GET" || url.searchParams.has("email") || url.searchParams.has("password"))) {
        unexpectedNavigation = true;
        await request.abort();
      } else if (url.pathname.endsWith(`/auth/${route}`)) {
        const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type,authorization", "access-control-allow-methods": "POST,OPTIONS" };
        if (req.method() === "OPTIONS") {
          await request.fulfill({ status: 204, headers });
          return;
        }
        submissions++;
        const body = req.postDataJSON();
        correctBody &&= req.method() === "POST" && body.email === email && body.password === password && !url.search && !req.headers().authorization;
        await request.fulfill({ status: route === "register" ? 201 : 200, headers, json: { access_token: "synthetic-auth-hydration-token" } });
      } else {
        await request.continue();
      }
    });
    // No real protected API activity from the mock authentication result.
    await page.route(url => url.hostname === "127.0.0.1" && url.origin !== new URL(baseURL!).origin && !url.pathname.endsWith(`/auth/${route}`), r => r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, json: { detail: "Synthetic fixture" } }));

    await page.goto(`/${route}?intent=review-demo`, { waitUntil: "domcontentloaded" });
    const emailInput = page.getByLabel("Email", { exact: true });
    const passwordInput = page.getByLabel("Password", { exact: true });
    await expect(emailInput).toBeEnabled({ timeout: 45_000 });
    await expect(passwordInput).toHaveAttribute("autocomplete", route === "register" ? "new-password" : "current-password");
    await expect(emailInput).toHaveAttribute("autocomplete", "username");
    await expect(page.locator("form input[name]")).toHaveCount(0);
    await emailInput.fill(email);
    await passwordInput.fill(password);
    await passwordInput.press("Enter");

    if (route === "register") {
      await expect(page.getByRole("heading", { name: "Continue your AI review practice" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Practise reviewing an AI change (no model needed)" })).toHaveAttribute("href", "/change-impact");
    } else {
      await expect(page).toHaveURL(/\/change-impact$/);
    }
    expect(submissions).toBe(1);
    expect(correctBody).toBe(true);
    expect(unexpectedNavigation).toBe(false);
  });
}
