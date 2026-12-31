// Browser tests for Barfi Plus, discount codes, plan badges, plan shields and the Super link (tests/e2e/plans). The app
// is built with a fake Supabase address (https://sb.e2e.test) that plans/fakeSupabase.ts answers in the browser by
// running the real migrations in PGlite. Run:  PW_BUILD=1 npx playwright test -c playwright.plans.config.ts
import { defineConfig, devices } from "@playwright/test";
import { chromeArgs } from "./playwright.config";

const PORT = Number(process.env.PW_PORT ?? 4318);
const DIST = "tests/e2e/.dist-plans";
export default defineConfig({
  testDir: "./plans",
  testMatch: /.*\.e2e\.ts$/,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "results/plans-results.json" }]],
  outputDir: "results/plans-artifacts",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure", locale: "fa-IR", timezoneId: "Asia/Kabul", launchOptions: { args: chromeArgs } },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: { args: chromeArgs } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 }, launchOptions: { args: chromeArgs } } },
  ],
  webServer: {
    command: `${process.env.PW_BUILD ? `VITE_SUPABASE_URL=https://sb.e2e.test VITE_SUPABASE_ANON_KEY=e2e-anon npx vite build --mode e2e --outDir ${DIST} && ` : ""}npx vite preview --outDir ${DIST} --port ${PORT} --strictPort --host 127.0.0.1`,
    cwd: new URL("../..", import.meta.url).pathname,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
