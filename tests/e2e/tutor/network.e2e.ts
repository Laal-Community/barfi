// Network loss and server problems: offline before start, offline mid-turn, busy/rate-limited, not configured,
// review failing at the end (the local notes must still give a review and nothing completed is lost).
import { test, expect, say } from "../fixtures/app";
import { TutorUi } from "./ui";

const NOT_YET = "tutor UI not integrated on this build";

test.describe("tutor network failures", () => {
  test("offline before start: clear message, no fake start; back online it starts", async ({ app, mock, context }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await context.setOffline(true);
    await app.evaluate(() => window.dispatchEvent(new Event("offline")));
    const start = ui.id("tutor-start");
    if (await start.isEnabled().catch(() => false)) await start.click();
    await expect(ui.error.or(app.getByTestId("tutor-offline")).first()).toBeVisible();
    expect(mock.count("start")).toBe(0);
    await context.setOffline(false);
    await app.evaluate(() => window.dispatchEvent(new Event("online")));
    const retry = ui.id("tutor-retry");
    if (await retry.isVisible().catch(() => false)) await retry.click();
    await ui.start();
    await ui.expectPhase(/speaking|ready/, 20_000);
    expect(mock.count("start")).toBe(1);
  });

  test("offline mid-turn: learner keeps the turn, history kept, next turn works after reconnect", async ({ app, mock, context }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await context.setOffline(true);
    await app.evaluate(() => window.dispatchEvent(new Event("offline")));
    await say(app, "I goes to school");
    await ui.mic.click();
    await ui.expectPhase("ready", 20_000);
    await expect(ui.error.or(app.getByTestId("tutor-offline")).or(app.getByTestId("tutor-problem")).first()).toBeVisible();
    await context.setOffline(false);
    await app.evaluate(() => window.dispatchEvent(new Event("online")));
    await say(app, "I go to school");
    await ui.mic.click();
    await expect.poll(() => mock.calls.filter((c) => c.action === "turn" && c.status === 200).length, { timeout: 15_000 }).toBe(1);
    const turn = mock.calls.filter((c) => c.action === "turn").at(-1)!;
    const history = turn.body.history as { role: string; text: string }[];
    expect(history[0]?.role).toBe("barfi");
    expect(history[0]?.text).toBe(mock.replies[0].say);
  });

  test("server busy (429) on a turn: friendly retry, session not lost", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    mock.failNext("turn", 429, "busy");
    await say(app, "Hello");
    await ui.mic.click();
    await ui.expectPhase("ready", 20_000);
    await expect(ui.error.or(app.getByTestId("tutor-problem")).first()).toBeVisible();
    await say(app, "Hello");
    await ui.mic.click();
    await expect.poll(() => mock.calls.filter((c) => c.action === "turn" && c.status === 200).length).toBe(1);
  });

  test("server not configured (503): says so, offers no dead start button", async ({ app, mock }) => {
    mock.configured = false;
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    const start = ui.id("tutor-start");
    if (await start.isVisible() && await start.isEnabled()) await start.click();
    await expect(ui.error.or(app.getByTestId("tutor-unconfigured")).first()).toBeVisible();
    await expect(ui.screen).not.toHaveAttribute("data-phase", /speaking|ready|listening/);
  });

  test("start fails (502) then retry works", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    mock.failNext("start", 502, "upstream");
    await ui.start();
    await ui.expectPhase("error", 15_000);
    await ui.id("tutor-retry").click();
    const st = ui.id("tutor-start");
    if (await st.isVisible().catch(() => false)) await st.click();
    await ui.expectPhase(/speaking|ready/, 20_000);
  });

  test("review call fails at the end: a review is still shown from the session's own notes", async ({ app, mock }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await ui.start();
    await ui.expectPhase("ready", 20_000);
    await say(app, "I goes to school");
    await ui.mic.click();
    await expect.poll(() => mock.count("turn")).toBe(1);
    await ui.expectPhase(/speaking|ready/);
    mock.failNext("review", 502, "upstream", 3);
    await ui.id("tutor-end").click();
    const confirm = app.getByTestId("tutor-end-confirm");
    if (await confirm.isVisible({ timeout: 1500 }).catch(() => false)) await confirm.click();
    await expect(ui.review).toBeVisible({ timeout: 30_000 });
    // the correction gathered during the session (turn reply) must be in the fallback review
    await expect(ui.review.getByText("I go to school").first()).toBeVisible();
  });
});
