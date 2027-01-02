import { defineConfig } from "@playwright/test";

// Pure consent-payload checks, no server, browser or provider.
export default defineConfig({ testDir: "./tests", testMatch: "review-ai-consent.spec.ts", workers: 1, reporter: "list" });
