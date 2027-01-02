import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const root = path.resolve(__dirname, "../..");

export default defineConfig({
  testDir: "./tests",
  testMatch: ["retention.spec.ts", "auth-hydration.spec.ts"],
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:3019", trace: "retain-on-failure" },
  projects: [
    { name: "mobile-360", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 800 } } },
    { name: "desktop-1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: "uv run --project apps/api python apps/api/scripts/serve_retention_e2e.py",
      cwd: root,
      url: "http://127.0.0.1:8019/health",
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "npm run dev -- --port 3019",
      cwd: __dirname,
      url: "http://127.0.0.1:3019/login",
      env: { NEXT_PUBLIC_API_URL: "http://127.0.0.1:8019", NEXT_DIST_DIR: ".next-retention-e2e" },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
