import { defineConfig } from "@playwright/test";

// Pure mocked transport checks; no web server, browser or external requests.
export default defineConfig({
  testDir: "./tests",
  testMatch: "api-auth-transport.spec.ts",
  workers: 1,
  reporter: "list",
});
