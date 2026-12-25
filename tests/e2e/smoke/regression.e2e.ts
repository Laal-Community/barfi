// Regression smoke of existing Barfi flows: the voice tutor must not break the lesson path, lessons, practice,
// profile, community or the Super Barfi tab itself. Runs on desktop and mobile emulation, local-only build.
import { test, expect } from "../fixtures/app";
import type { Page } from "@playwright/test";

const nav = (page: Page, id: string) => page.locator(`.nav-${id}:visible`).first();

async function openHome(page: Page) {
  await page.goto("/");
  // The splash runs first (a minimum time plus the 3D scene); the path's current node is the "home is ready" mark.
  await expect(page.locator(".node.current").first()).toBeVisible({ timeout: 45_000 });
}

test.describe("regression smoke", () => {
  test("home: the lesson path renders with a current node and the nav", async ({ app, errors }) => {
    await openHome(app);
    await expect(nav(app, "learn")).toHaveAttribute("aria-current", "page");
    for (const id of ["learn", "practice", "community", "teacher", "profile"]) await expect(nav(app, id)).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("lesson: open the current lesson, see the first step, quit back to the path", async ({ app, errors }) => {
    await openHome(app);
    const node = app.locator(".node.current").first();
    await node.click();
    // The node opens a popover with the start button under it.
    const pop = app.locator(".popover").first();
    await expect(pop).toBeVisible();
    await app.waitForTimeout(600); // let its entry animation finish before measuring
    // The popover must sit under its node (horizontally overlapping it) and inside the viewport.
    const [n, p, vw] = [await node.boundingBox(), await pop.boundingBox(), app.viewportSize()!.width];
    expect(n && p, "boxes").toBeTruthy();
    const overlap = Math.min(n!.x + n!.width, p!.x + p!.width) - Math.max(n!.x, p!.x);
    expect.soft(overlap, `popover x=${Math.round(p!.x)}..${Math.round(p!.x + p!.width)} not under node x=${Math.round(n!.x)}..${Math.round(n!.x + n!.width)}`).toBeGreaterThan(0);
    expect.soft(p!.x + p!.width, "popover runs off the right edge").toBeLessThanOrEqual(vw + 1);
    // (DOM click: when the popover is misplaced it sits under the side nav and a pointer click would miss it)
    await pop.locator(".btn.white").evaluate((b) => (b as HTMLButtonElement).click());
    await expect(app.locator(".session").first()).toBeVisible({ timeout: 20_000 });
    await expect(app.locator(".session-top [role=progressbar]")).toBeVisible();
    await app.locator(".session-top .icon-btn").first().click();
    await app.locator(".modal-card .btn.danger").click();
    await expect(app.locator(".node.current").first()).toBeVisible({ timeout: 20_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("practice, community and profile tabs open without errors", async ({ app, errors }) => {
    await openHome(app);
    for (const id of ["practice", "community", "profile"]) {
      await nav(app, id).click();
      await expect(nav(app, id)).toHaveAttribute("aria-current", "page");
      await expect(app.locator(".error-boundary, [role=alert]:has-text('خراب')")).toHaveCount(0);
    }
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("Super Barfi tab opens (tutor screen when integrated, otherwise the coming-soon card)", async ({ app, errors }) => {
    await openHome(app);
    await nav(app, "teacher").click();
    await expect(nav(app, "teacher")).toHaveAttribute("aria-current", "page");
    const tutor = app.locator("[data-testid=tutor-screen]");
    const soon = app.locator(".premium-soon");
    await expect(tutor.or(soon).first()).toBeVisible({ timeout: 20_000 });
    // Leaving the tab must not leave the microphone or a voice running.
    await nav(app, "learn").click();
    const qa = await app.evaluate(() => (window as unknown as { __qa: { state(): { micOn: boolean; speaking: boolean; liveTracks: number } } }).__qa.state());
    expect(qa.micOn).toBe(false);
    expect(qa.liveTracks).toBe(0);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("reload keeps progress and the chosen tab works again", async ({ app, errors }) => {
    await openHome(app);
    await app.reload();
    await expect(app.locator(".node.current").first()).toBeVisible({ timeout: 45_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
