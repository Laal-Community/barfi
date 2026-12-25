// The five-minute clock with Playwright's fake clock (page.clock): accuracy, background / screen sleep (the wall
// clock jumps while no timers run), refresh mid-session, refresh after the deadline, a wrong device clock, the
// server refusing a late turn, and what must stop at time-up (mic, voice, further turns).
import { test, expect, qaState, say, advance, setHidden } from "../fixtures/app";
import { SESSION_MS } from "../fixtures/mockTutor";
import { TutorUi } from "./ui";

const NOT_YET = "tutor UI not integrated on this build";
const near = (actual: number, expected: number, tol = 3) => expect(Math.abs(actual - expected), `timer ${actual}s, expected ≈${expected}s`).toBeLessThanOrEqual(tol);

test.describe("five-minute timer", () => {
  test.beforeEach(async ({ app }) => { await app.clock.install(); });

  test("counts down accurately: 5:00 → 4:00 after a minute → 2:00 after three", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    near(await ui.secondsLeft(), 300);
    await advance(app, mock, 60_000);
    near(await ui.secondsLeft(), 240);
    await advance(app, mock, 120_000);
    near(await ui.secondsLeft(), 120);
  });

  test("background / screen sleep: wall clock jumps 2 min with no timers firing; timer is right on return", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await setHidden(app, true);
    // pauseAt moves Date.now() forward WITHOUT running intervals/timeouts in between: exactly what a sleeping
    // phone or a throttled background tab does. An interval-counted timer would still say ~5:00 here.
    const now = await app.evaluate(() => Date.now());
    mock.advance(120_000);
    await app.clock.pauseAt(now + 120_000);
    await app.clock.resume();
    await setHidden(app, false);
    await app.waitForTimeout(1200);
    near(await ui.secondsLeft(), 180);
    // the microphone must not have been left on in the background
    expect((await qaState(app)).micOn).toBe(false);
  });

  test("backgrounding stops the microphone and the voice", async ({ app }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await app.evaluate(() => { (window as unknown as { __qa: { listenMs: number } }).__qa.listenMs = 20_000; });
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await say(app, "something long");
    await ui.mic.click();
    await expect.poll(async () => (await qaState(app)).micOn).toBe(true);
    await setHidden(app, true);
    await expect.poll(async () => (await qaState(app)).micOn, { timeout: 2000 }).toBe(false);
  });

  test("time up: session ends by itself, mic and voice stop, review shows, no more turns", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await app.evaluate(() => { (window as unknown as { __qa: { listenMs: number } }).__qa.listenMs = 60_000; });
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await advance(app, mock, SESSION_MS - 20_000);
    await say(app, "talking right at the end");
    await ui.mic.click();
    await expect.poll(async () => (await qaState(app)).micOn).toBe(true);
    await advance(app, mock, 21_000);
    await ui.expectPhase(/ending|review/, 10_000);
    const s = await qaState(app);
    expect(s.micOn, "mic still on after time-up").toBe(false);
    expect(s.speaking, "voice still playing after time-up").toBe(false);
    expect(s.liveTracks).toBe(0);
    await expect(ui.review).toBeVisible({ timeout: 20_000 });
    const turnsAtEnd = mock.count("turn");
    await advance(app, mock, 30_000);
    expect(mock.count("turn")).toBe(turnsAtEnd);
    await expect(ui.timer.or(ui.review).first()).toBeVisible();
  });

  test("refresh mid-session resumes the same session with the right time (no second start)", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await advance(app, mock, 90_000);
    await app.reload();
    await expect(app.locator(".node.current").first().or(ui.screen).first()).toBeVisible({ timeout: 45_000 });
    if (!(await ui.screen.isVisible())) await app.locator(".nav-teacher:visible").first().click();
    await ui.expectPhase(/ready|speaking/, 20_000);
    near(await ui.secondsLeft(), 210, 5);
    expect(mock.count("start")).toBe(1);
    await say(app, "I am back");
    await ui.mic.click();
    await expect.poll(() => mock.count("turn")).toBe(1);
    expect(mock.calls.find((c) => c.action === "turn")!.body.token).toBe("tok-qa-1");
  });

  test("refresh after the deadline finalises the session as interrupted (no new turns)", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await advance(app, mock, 60_000);
    // close the app, come back after the deadline
    const now = await app.evaluate(() => Date.now());
    mock.advance(SESSION_MS);
    await app.clock.pauseAt(now + SESSION_MS);
    await app.clock.resume();
    await app.reload();
    await expect(app.locator(".node.current").first().or(ui.screen).first()).toBeVisible({ timeout: 45_000 });
    if (!(await ui.screen.isVisible())) await app.locator(".nav-teacher:visible").first().click();
    await ui.expectPhase(/ending|review|idle/, 20_000);
    expect(mock.count("turn")).toBe(0);
    expect(mock.count("start")).toBe(1);
    const saved = await app.evaluate(() => Object.keys(localStorage).filter((k) => /tutor/i.test(k)).map((k) => localStorage.getItem(k) ?? "").join("\n"));
    expect(saved).toMatch(/interrupted|completed/);
  });

  test("server says the session is over (410): ends gracefully, review still shown", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    mock.failNext("turn", 410, "session-over");
    await say(app, "Hello");
    await ui.mic.click();
    await ui.expectPhase(/ending|review/, 15_000);
    await expect(ui.review).toBeVisible({ timeout: 20_000 });
  });
});

test.describe("wrong device clock", () => {
  test("phone clock 2 hours behind the server: timer still shows 5:00 and ends on the server's deadline", async ({ app, mock }) => {
    mock.skew = 2 * 60 * 60_000; // server is 2 h ahead of this device
    await app.clock.install();
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    near(await ui.secondsLeft(), 300);
    await advance(app, mock, SESSION_MS + 1000);
    await ui.expectPhase(/ending|review/, 10_000);
  });
});
