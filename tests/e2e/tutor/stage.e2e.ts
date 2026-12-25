// 3D Barfi on the tutor screen: WebGL renders (SwiftShader here), the mouth follows the speech timeline
// (viseme changes driven by word boundaries, silent when done), the WebGL-less fallback, and that rendering
// stops when the tutor is not visible (tab switch / app in background).
import { test, expect, qaState, setHidden } from "../fixtures/app";
import { TutorUi } from "./ui";

const NOT_YET = "tutor UI not integrated on this build";

/** "webgl" | "fallback": data-renderer when the stage carries it, else a canvas (3D) vs Barfi's still image. */
async function renderer(ui: TutorUi): Promise<string> {
  const attr = await ui.stage.getAttribute("data-renderer");
  if (attr) return attr;
  if (await ui.stage.locator("canvas").count()) return "webgl";
  if (await ui.stage.locator("img").count()) return "fallback";
  return "none";
}

test.describe("tutor stage and lip sync", () => {
  test("renders Barfi with WebGL", async ({ app }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await expect(ui.stage).toBeVisible();
    await expect.poll(() => renderer(ui), { timeout: 30_000 }).toBe("webgl");
    await expect(ui.stage.locator("canvas")).toHaveCount(1);
    const d0 = (await qaState(app)).draws;
    await app.waitForTimeout(1000);
    expect((await qaState(app)).draws).toBeGreaterThan(d0);
  });

  test("mouth follows speech: several visemes while Barfi speaks, word boundaries drive it, silent after", async ({ app }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    // slow the fake voice so the sampler sees the whole line
    await app.evaluate(() => { (window as unknown as { __qa: { wordMs: number } }).__qa.wordMs = 380; });
    await ui.start();
    await expect.poll(async () => (await qaState(app)).speaking, { timeout: 20_000 }).toBe(true);
    const seen = await app.evaluate(async () => {
      const el = document.querySelector("[data-testid=tutor-stage]") ?? document.querySelector(".ts-stage [data-viseme], .ts-stage [data-mouth], .ts-stage");
      const out: string[] = [];
      const qa = (window as unknown as { __qa: { speaking: boolean } }).__qa;
      const t0 = performance.now();
      while (qa.speaking && performance.now() - t0 < 15_000) {
        out.push(el?.getAttribute("data-viseme") ?? el?.getAttribute("data-mouth") ?? "?");
        await new Promise((r) => setTimeout(r, 40));
      }
      return out;
    });
    const distinct = new Set(seen.filter((v) => v !== "?" && v !== "sil"));
    expect(distinct.size, `visemes seen while speaking: ${[...new Set(seen)].join(",")}`).toBeGreaterThanOrEqual(3);
    expect((await qaState(app)).boundaries).toBeGreaterThan(3);
    await ui.expectPhase(/ready/, 20_000);
    await app.waitForTimeout(300);
    const after = await ui.stage.getAttribute("data-viseme");
    if (after !== null) expect(after).toBe("sil");
  });

  test("stops rendering when the tutor is hidden (other tab, background)", async ({ app }) => {
    const ui = new TutorUi(app);
    test.skip(!(await ui.open()), NOT_YET);
    await expect.poll(() => renderer(ui), { timeout: 30_000 }).toBe("webgl");
    await setHidden(app, true);
    await app.waitForTimeout(500);
    const d0 = (await qaState(app)).draws;
    await app.waitForTimeout(1500);
    expect((await qaState(app)).draws - d0, "WebGL kept drawing while the page was hidden").toBeLessThanOrEqual(2);
    await setHidden(app, false);
    await app.locator(".nav-practice:visible").first().click();
    await app.waitForTimeout(800);
    const d1 = (await qaState(app)).draws;
    await app.waitForTimeout(1500);
    expect((await qaState(app)).draws - d1, "WebGL kept drawing after leaving the Super tab").toBeLessThanOrEqual(2);
  });

  test.describe("no WebGL", () => {
    test.use({ seed: { qa: { noWebGL: true } } });
    test("falls back to Barfi's still portrait and the session still works", async ({ app, errors }) => {
      const ui = new TutorUi(app);
      test.skip(!(await ui.open()), NOT_YET);
      await expect.poll(() => renderer(ui), { timeout: 20_000 }).toBe("fallback");
      await expect(ui.stage.locator("img")).toBeVisible();
      await ui.start();
      await ui.expectPhase(/speaking|ready/, 20_000);
      expect(errors.filter((e) => !/webgl/i.test(e)), errors.join("\n")).toEqual([]);
    });
  });
});
