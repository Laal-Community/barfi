// Voice tutor: a full session through the real UI and the real speech layer (src/tutor/speech/web.ts) with the
// browser's speech APIs faked (fixtures/fakeSpeech.js) and /api/tutor mocked (fixtures/mockTutor.ts).
import { test, expect, qaState, say } from "../fixtures/app";
import { TutorUi } from "./ui";

const NOT_YET = "tutor UI not integrated on this build (Super tab shows the coming-soon card)";

test.describe("tutor session", () => {
  test("happy path: start, Barfi speaks, learner speaks, correction, end early, review saved, mic off", async ({ app, mock, errors }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.expectPhase("idle");
    await ui.start("beginner");
    expect(mock.count("start")).toBe(1);
    // Barfi's opening line is spoken with the real (faked) speechSynthesis
    await expect.poll(async () => (await qaState(app)).spoken[0]).toBe(mock.replies[0].say);
    await ui.expectPhase("ready", 20_000);
    expect(await ui.secondsLeft()).toBeGreaterThanOrEqual(290);
    // The learner talks
    await say(app, "I goes to school every day");
    await ui.mic.click();
    await expect(ui.micOn).toBeVisible();
    await expect.poll(() => mock.count("turn"), { timeout: 15_000 }).toBe(1);
    const turn = mock.calls.find((c) => c.action === "turn")!;
    expect(turn.body.text).toBe("I goes to school every day");
    expect(Array.isArray(turn.body.history)).toBe(true);
    expect(turn.body.token).toBeTruthy();
    // The correction reaches the learner
    await expect(app.getByText("I go to school").first()).toBeVisible();
    await ui.expectPhase(/speaking|ready/);
    await expect(ui.micOn).toBeHidden();
    // End early → review
    await ui.endEarly();
    await expect(ui.review).toBeVisible({ timeout: 20_000 });
    expect(mock.count("review")).toBe(1);
    await expect(ui.review.getByText(mock.review.corrections[0].better)).toBeVisible();
    await expect(ui.review.getByText(mock.review.vocab[0].word).first()).toBeVisible();
    await expect(ui.review.getByText(new RegExp(String(mock.review.score)))).toBeVisible();
    await expect(ui.review.getByText(mock.review.nextPractice)).toBeVisible();
    const s = await qaState(app);
    expect(s.micOn).toBe(false);
    expect(s.speaking).toBe(false);
    expect(s.liveTracks).toBe(0);
    expect(s.overlap, "microphone was on while Barfi spoke").toBe(0);
    // Result kept locally (history) so a refresh still shows it
    const saved = await app.evaluate(() => Object.keys(localStorage).filter((k) => /tutor/i.test(k)).map((k) => localStorage.getItem(k) ?? "").join("\n"));
    expect(saved).toContain("qa-1");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("duplicate sessions: a double tap on start opens exactly one session", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    const l = ui.id("tutor-level-beginner");
    if (await l.isVisible().catch(() => false)) await l.click();
    await ui.id("tutor-start").dblclick();
    await ui.expectPhase(/speaking|ready/, 20_000);
    await app.waitForTimeout(800);
    expect(mock.count("start")).toBe(1);
  });

  test("duplicate sessions: a second tab does not start a second session while one runs", async ({ app, mock, context }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase(/speaking|ready/, 20_000);
    const tab2 = await context.newPage();
    await mock.attach(tab2);
    const ui2 = new TutorUi(tab2);
    await ui2.open();
    // Either it resumes the running session or it refuses; it must not call start again.
    const startBtn = ui2.id("tutor-start");
    if (await startBtn.isVisible().catch(() => false) && await startBtn.isEnabled()) await startBtn.click();
    await tab2.waitForTimeout(1500);
    expect(mock.count("start")).toBe(1);
  });

  test("Dari explanation on request reaches the server and is shown", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await ui.id("tutor-explain").click();
    await say(app, "I goes to school");
    if (await ui.phase() === "ready") await ui.mic.click();
    await expect.poll(() => mock.count("turn"), { timeout: 15_000 }).toBe(1);
    expect(mock.calls.find((c) => c.action === "turn")!.body.explainIn).toBe("fa");
    await expect(app.getByText("با «I» فعل").first()).toBeVisible();
  });

  test("typing instead of speaking works (and is the fallback without speech recognition)", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await ui.typeLine("I like football");
    await expect.poll(() => mock.count("turn")).toBe(1);
    expect(mock.calls.find((c) => c.action === "turn")!.body.text).toBe("I like football");
  });

  test("mute silences Barfi but keeps the text; replay speaks the last line again", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    const spokenBefore = (await qaState(app)).spoken.length;
    await ui.id("tutor-mute").click();
    await say(app, "I goes to school");
    await ui.mic.click();
    await expect.poll(() => mock.count("turn")).toBe(1);
    await ui.expectPhase("ready", 20_000);
    expect((await qaState(app)).spoken.length, "muted, so nothing new should be spoken").toBe(spokenBefore);
    await expect(app.getByText(mock.replies[1].say).first()).toBeVisible();
    await ui.id("tutor-mute").click();
    await ui.id("tutor-replay").click();
    await expect.poll(async () => (await qaState(app)).spoken.at(-1)).toBe(mock.replies[1].say);
  });
});

test.describe("hands-free", () => {
  test.use({ seed: { tutorSettings: { handsFree: true } } });
  test("after Barfi's line the mic opens by itself (never while speaking) and the answer is sent", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await say(app, "My name is Ahmad");
    await ui.start();
    await expect.poll(() => mock.count("turn"), { timeout: 25_000 }).toBe(1);
    expect(mock.calls.find((c) => c.action === "turn")!.body.text).toBe("My name is Ahmad");
    expect((await qaState(app)).overlap, "mic opened while Barfi was still speaking").toBe(0);
  });
});

test.describe("tutor speech edge cases", () => {
  test("nothing heard: back to the learner's turn, mic off, can retry", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await say(app, { error: "no-speech" });
    await ui.mic.click();
    await ui.expectPhase("ready");
    expect((await qaState(app)).micOn).toBe(false);
    expect(mock.count("turn")).toBe(0);
    await say(app, "Hello Barfi");
    await ui.mic.click();
    await expect.poll(() => mock.count("turn")).toBe(1);
  });

  test("speech network error: friendly message and retry, session continues", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await say(app, { error: "network" });
    await ui.mic.click();
    await ui.expectPhase("ready");
    await expect(ui.id("tutor-hear-problem").first()).toBeVisible();
    await say(app, "Hello again");
    await ui.mic.click();
    await expect.poll(() => mock.count("turn")).toBe(1);
  });

  test("stop button turns the microphone off immediately", async ({ app }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await app.evaluate(() => { (window as unknown as { __qa: { listenMs: number } }).__qa.listenMs = 8000; });
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await say(app, "a long sentence that is never finished");
    await ui.mic.click();
    await expect(ui.micOn).toBeVisible();
    expect((await qaState(app)).micOn).toBe(true);
    const stop = ui.id("tutor-stop");
    await (await stop.isVisible() ? stop : ui.mic).click();
    await expect.poll(async () => (await qaState(app)).micOn, { timeout: 1000 }).toBe(false);
    await expect(ui.micOn).toBeHidden();
  });
});

test.describe("tutor without permissions or APIs", () => {
  test.describe("microphone denied", () => {
    test.use({ seed: { qa: { denyMic: true } } });
    test("denied mic shows how to allow it, offers typing, no crash", async ({ app, mock, errors }) => {
      const ui = new TutorUi(app);
      test.skip(!(await ui.open()), NOT_YET);
      await ui.start();
      await ui.expectPhase("ready", 20_000);
      await ui.mic.click();
      await expect(ui.id("tutor-mic-denied").first()).toBeVisible();
      expect((await qaState(app)).micOn).toBe(false);
      expect(mock.count("turn")).toBe(0);
      expect(errors, errors.join("\n")).toEqual([]);
    });
  });
  test.describe("no speech recognition (Firefox-like)", () => {
    test.use({ seed: { qa: { noRecognition: true } } });
    test("offers typing instead of a dead mic button", async ({ app }) => {
      const ui = new TutorUi(app);
      test.skip(!(await ui.open()), NOT_YET);
      await ui.start();
      await ui.expectPhase("ready", 20_000);
      await expect(ui.id("tutor-text")).toBeVisible();
      if (await ui.mic.isVisible()) await expect(ui.mic).toBeDisabled();
    });
  });
  test.describe("no speech synthesis", () => {
    test.use({ seed: { qa: { noSynthesis: true } } });
    test("Barfi's lines still appear as text and the session moves on", async ({ app, mock, errors }) => {
      const ui = new TutorUi(app);
      test.skip(!(await ui.open()), NOT_YET);
      await ui.start();
      await ui.expectPhase("ready", 20_000);
      await expect(app.getByText(mock.replies[0].say).first()).toBeVisible();
      expect(errors, errors.join("\n")).toEqual([]);
    });
  });
});
