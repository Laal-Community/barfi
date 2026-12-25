// Shared Playwright fixture: a learner who already finished onboarding (local-only build, no sign-in), the speech
// fakes, the /api/tutor mock and helpers that move the page clock and the mock server clock together.
import { test as base, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { MockTutor } from "./mockTutor";

const FAKE_SPEECH = readFileSync(new URL("./fakeSpeech.js", import.meta.url), "utf8");

export interface Seed { language?: "fa" | "ps"; course?: string; name?: string; extra?: Record<string, unknown>; qa?: Record<string, unknown>; tutorSettings?: Record<string, unknown> }

export function seedScript(seed: Seed = {}) {
  const progress = {
    state: {
      language: seed.language ?? "fa",
      course: seed.course ?? "en",
      profile: { name: seed.name ?? "QA", level: 0, reason: 0, goal: 1 },
      ...(seed.extra ?? {}),
    },
    version: 3,
  };
  // Only seed on a clean origin, so a reload keeps whatever the app saved (resume tests depend on it).
  return `(() => { try {
    if (!localStorage.getItem("barfi-progress")) localStorage.setItem("barfi-progress", ${JSON.stringify(JSON.stringify(progress))});
    // Hands-free (mic opens by itself after Barfi speaks) is off by default here so each test drives the mic itself;
    // tutor/session.e2e.ts has its own hands-free test.
    if (!localStorage.getItem("barfi-tutor-settings")) localStorage.setItem("barfi-tutor-settings", ${JSON.stringify(JSON.stringify({ handsFree: false, ...(seed.tutorSettings ?? {}) }))});
    localStorage.setItem("__qa_cfg", ${JSON.stringify(JSON.stringify(seed.qa ?? {}))});
    localStorage.setItem("barfi-reminders-asked", "1");
    localStorage.setItem("barfi-install-prompt-dismissed", String(Date.now()));
  } catch (e) {} })();`;
}

/** Console errors and uncaught exceptions, collected per test (asserted empty by smoke tests). */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    // Network noise of an offline, local-only test build is not an app bug.
    if (/Failed to load resource|net::ERR_|ERR_INTERNET_DISCONNECTED|fonts\.g|favicon/i.test(t)) return;
    errors.push(`console: ${t}`);
  });
  return errors;
}

export const test = base.extend<{ mock: MockTutor; seed: Seed; app: Page; errors: string[] }>({
  seed: [{}, { option: true }],
  mock: async ({}, use) => { await use(new MockTutor()); },
  errors: async ({ page }, use) => { await use(watchErrors(page)); },
  app: async ({ page, mock, seed }, use) => {
    await page.addInitScript(FAKE_SPEECH);
    await page.addInitScript(seedScript(seed));
    await mock.attach(page);
    // Nothing leaves the machine except the test server: third-party calls would make the tests flaky.
    await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
    await use(page);
  },
});

export { expect };

/** Move the page's fake clock and the mock server's clock forward together (page.clock must be installed). */
export async function advance(page: Page, mock: MockTutor, ms: number) {
  mock.advance(ms);
  await page.clock.fastForward(ms);
}

export async function qaState(page: Page) {
  return page.evaluate(() => (window as unknown as { __qa: { state(): Record<string, unknown> } }).__qa.state()) as Promise<{
    micOn: boolean; recStarts: number; spoken: string[]; boundaries: number; speaking: boolean; cancels: number; liveTracks: number; overlap: number; raf: number; draws: number;
  }>;
}

export async function say(page: Page, what: string | { error: string }) {
  await page.evaluate((w) => (window as unknown as { __qa: { say(x: unknown): void } }).__qa.say(w), what);
}

export async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((h) => (window as unknown as { __qa: { setHidden(x: boolean): void } }).__qa.setHidden(h), hidden);
}
