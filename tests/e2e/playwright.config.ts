// Barfi end-to-end tests (Playwright, Chromium). Runs against `vite preview` of a local-only build (no Supabase keys:
// the app opens without the sign-in gate) with Chrome's fake microphone and the speech fakes in fixtures/.
//
//   cd tests/e2e && npm ci && npx playwright install chromium   (first time; on Debian/Ubuntu also: sudo npx playwright install-deps chromium)
//   npm run build:e2e   (from the repo root; or let PW_BUILD=1 do it)   then   npx playwright test
//
// Projects: desktop (Chrome 1366x900) and mobile (Pixel 7 emulation, touch, 412x915). Safari/WebKit is NOT run here
// (no WebKit on this Linux arm64 host); see docs/tutor-test-plan.md for the manual iPhone checklist.
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PW_PORT ?? 4317);
const ROOT = new URL("../..", import.meta.url).pathname;
const DIST = process.env.PW_DIST ?? "tests/e2e/.dist";

export const chromeArgs = [
  "--use-fake-ui-for-media-stream",      // grant the microphone prompt automatically
  "--use-fake-device-for-media-stream",  // a synthetic microphone (beep) instead of real hardware
  "--autoplay-policy=no-user-gesture-required",
  "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist",
];

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  testIgnore: process.env.PW_LIVE ? ["plans/**"] : ["live/**", "plans/**"], // plans/ has its own config (playwright.plans.config.ts)
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "results/results.json" }], ["html", { outputFolder: "results/html", open: "never" }]],
  outputDir: "results/artifacts",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "fa-IR",
    timezoneId: "Asia/Kabul",
    launchOptions: { args: chromeArgs },
    permissions: ["microphone"],
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 }, launchOptions: { args: chromeArgs } } },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: { args: chromeArgs } } },
  ],
  webServer: {
    command: `${process.env.PW_BUILD ? `env -u VITE_SUPABASE_URL -u VITE_SUPABASE_ANON_KEY npx vite build --mode e2e --outDir ${DIST} && ` : ""}npx vite preview --outDir ${DIST} --port ${PORT} --strictPort --host 127.0.0.1`,
    cwd: ROOT,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: true,
    timeout: 240_000,
  },
});
