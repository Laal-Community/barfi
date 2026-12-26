// Page object for the voice tutor screen. It relies on these data-testid hooks, which the tutor UI
// (src/tutor/ui/*, Agent 5 / lead) is asked to carry. See docs/tutor-test-plan.md § "Test hooks".
//
//   tutor-screen      root of the Super Barfi tutor; attribute data-phase = machine phase (idle|starting|speaking|
//                     ready|listening|thinking|ending|review|error)
//   tutor-level-<l>   level choice (beginner|intermediate|advanced)        tutor-start   start a session
//   tutor-timer       countdown text "m:ss"                                 tutor-progress session progress
//   tutor-mic         mic button (tap to talk / tap to stop)                tutor-mic-on   visible "mic on" indicator
//   tutor-mute        mute Barfi's voice                                    tutor-replay   replay the last line
//   tutor-transcript  transcript panel (optional)                           tutor-text / tutor-send  type instead
//   tutor-explain     ask for an explanation in Dari/Pashto                 tutor-end      end early
//   tutor-stage       3D stage; data-renderer="webgl"|"fallback"; data-mouth / data-viseme while speaking
//   tutor-review      session-complete screen (wentWell, corrections, vocab, pronunciation, score, next practice)
//   tutor-error       error/unsupported message                             tutor-retry    retry button
import { expect, type Locator, type Page } from "@playwright/test";

/** Class-name fallbacks for the hooks, matching src/tutor/ui/* as of the first integrated build (testids win when present). */
const FALLBACK: Record<string, string> = {
  "tutor-screen": ".tutor-home, .tutor-session, .tutor-review",
  "tutor-start": ".th-start",
  "tutor-level-beginner": ".th-levels .th-level >> nth=0",
  "tutor-level-intermediate": ".th-levels .th-level >> nth=1",
  "tutor-level-advanced": ".th-levels .th-level >> nth=2",
  "tutor-timer": ".ts-clock strong",
  "tutor-progress": ".ts-bar",
  "tutor-mic": ".ts-mic",
  "tutor-mic-on": ".ts-mic-on",
  "tutor-stop": ".ts-mic.live",
  "tutor-mute": ".ts-controls .ts-btn >> nth=0",
  "tutor-replay": ".ts-controls .ts-btn >> nth=1",
  "tutor-keyboard": ".ts-controls .ts-btn >> nth=2",
  "tutor-transcript": ".ts-transcript",
  "tutor-text": ".ts-type input",
  "tutor-send": ".ts-type button",
  "tutor-explain": ".ts-extras .btn >> nth=0",
  "tutor-explain-ps": ".ts-extras .btn >> nth=1",
  "tutor-end": ".ts-end",
  "tutor-end-confirm": ".ts-confirm .btn.primary",
  "tutor-stage": ".ts-stage, .th-stage",
  "tutor-review": ".tutor-review:not(.tr-writing)",
  "tutor-error": ".tutor-notice[role=alert], .tutor-notice[role=status]",
  "tutor-retry": ".th-start",
  "tutor-offline": ".tutor-notice",
  "tutor-unconfigured": ".tutor-notice",
  "tutor-problem": ".tutor-notice",
  "tutor-hear-problem": ".tutor-notice",
  "tutor-mic-denied": ".tutor-notice",
};

export class TutorUi {
  constructor(readonly page: Page) {}
  id(x: string): Locator {
    const t = this.page.getByTestId(x);
    return FALLBACK[x] ? t.or(this.page.locator(FALLBACK[x])).first() : t;
  }
  get screen() { return this.id("tutor-screen"); }
  get timer() { return this.id("tutor-timer"); }
  get mic() { return this.id("tutor-mic"); }
  get micOn() { return this.id("tutor-mic-on"); }
  get stage() { return this.id("tutor-stage"); }
  get review() { return this.id("tutor-review"); }
  get error() { return this.id("tutor-error"); }

  /** Opens the Super Barfi tab. Returns false (and the caller skips) when the tutor is not integrated yet. */
  async open(): Promise<boolean> {
    await this.page.goto("/");
    await expect(this.page.locator(".node.current").first()).toBeVisible({ timeout: 45_000 });
    await this.page.locator(".nav-teacher:visible").first().click();
    const soon = this.page.locator(".premium-soon");
    await expect(this.screen.or(soon).first()).toBeVisible({ timeout: 20_000 });
    return this.screen.isVisible();
  }

  /** The machine phase: data-phase when the screen carries it, otherwise read from which screen is shown. */
  async phase(): Promise<string> {
    return this.page.evaluate(() => {
      const el = document.querySelector("[data-testid=tutor-screen][data-phase], .tutor-session[data-phase]");
      if (el) return el.getAttribute("data-phase") ?? "?";
      if (document.querySelector(".tutor-review")) return document.querySelector(".tutor-review.tr-writing") ? "ending" : "review";
      if (document.querySelector(".tutor-home")) return document.querySelector(".tutor-home .tutor-notice[role=alert]") ? "error" : "idle";
      return "none";
    });
  }
  async expectPhase(p: string | RegExp, timeout = 15_000) {
    const re = typeof p === "string" ? new RegExp(`^${p}$`) : p;
    await expect.poll(() => this.phase(), { timeout, message: `tutor phase should match ${re}` }).toMatch(re);
  }

  async start(level: "beginner" | "intermediate" | "advanced" = "beginner") {
    const l = this.id(`tutor-level-${level}`);
    if (await l.isVisible().catch(() => false)) await l.click();
    await this.id("tutor-start").click();
  }

  /** Seconds left as shown on the countdown (Latin, Persian or Arabic-Indic digits). */
  async secondsLeft(): Promise<number> {
    const t = (await this.timer.innerText()).trim().replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    const m = t.match(/(\d+):(\d{2})/);
    if (!m) throw new Error(`timer text not m:ss: ${t}`);
    return Number(m[1]) * 60 + Number(m[2]);
  }

  /** Opens the typing box if it is behind the keyboard toggle, then sends a line. */
  async typeLine(text: string) {
    const input = this.id("tutor-text");
    if (!(await input.isVisible().catch(() => false))) await this.id("tutor-keyboard").click();
    await input.fill(text);
    await this.id("tutor-send").click();
  }

  async endEarly() {
    await this.id("tutor-end").click();
    const c = this.id("tutor-end-confirm");
    if (await c.isVisible({ timeout: 2000 }).catch(() => false)) await c.click();
  }
}
