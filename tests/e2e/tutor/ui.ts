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

export class TutorUi {
  constructor(readonly page: Page) {}
  id(x: string): Locator { return this.page.getByTestId(x); }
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

  async phase(): Promise<string | null> { return this.screen.getAttribute("data-phase"); }
  async expectPhase(p: string | RegExp, timeout = 15_000) { await expect(this.screen).toHaveAttribute("data-phase", p, { timeout }); }

  async start(level: "beginner" | "intermediate" | "advanced" = "beginner") {
    const l = this.id(`tutor-level-${level}`);
    if (await l.isVisible().catch(() => false)) await l.click();
    await this.id("tutor-start").click();
  }

  /** Seconds left as shown on the countdown. */
  async secondsLeft(): Promise<number> {
    const t = (await this.timer.innerText()).trim().replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    const m = t.match(/(\d+):(\d{2})/);
    if (!m) throw new Error(`timer text not m:ss: ${t}`);
    return Number(m[1]) * 60 + Number(m[2]);
  }

  async typeLine(text: string) {
    await this.id("tutor-text").fill(text);
    await this.id("tutor-send").click();
  }
}
