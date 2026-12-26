// Performance of the tutor screen: frames per second sampled with requestAnimationFrame (idle, speaking) at no
// throttle and with the CPU slowed 4x (a mid-range phone), long tasks, JS heap, and the size of what the tutor
// loads. Results go to results/perf-<project>.json for the QA report. SwiftShader (software WebGL) is much slower
// than a real GPU, so these numbers are a floor, not what a phone shows; thresholds are set for that.
import { test, expect, qaState } from "../fixtures/app";
import { TutorUi } from "../tutor/ui";
import { writeFileSync, mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";

interface Sample { fps: number; p5fps: number; frames: number; longTasks: number; longestTaskMs: number }

async function sampleFps(page: Page, ms = 4000): Promise<Sample> {
  return page.evaluate(async (dur) => {
    const deltas: number[] = [];
    let long = 0, longest = 0;
    const po = typeof PerformanceObserver !== "undefined" ? new PerformanceObserver((l) => { for (const e of l.getEntries()) { long++; longest = Math.max(longest, e.duration); } }) : null;
    try { po?.observe({ type: "longtask", buffered: false }); } catch { /* unsupported */ }
    await new Promise<void>((resolve) => {
      let last = performance.now(); const end = last + dur;
      const step = (t: number) => { deltas.push(t - last); last = t; if (t < end) requestAnimationFrame(step); else resolve(); };
      requestAnimationFrame(step);
    });
    po?.disconnect();
    const sorted = deltas.slice(1).sort((a, b) => a - b);
    const avg = sorted.reduce((s, d) => s + d, 0) / Math.max(1, sorted.length);
    const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? avg;
    return { fps: Math.round(1000 / avg), p5fps: Math.round(1000 / p95), frames: sorted.length, longTasks: long, longestTaskMs: Math.round(longest) };
  }, ms);
}

test.describe("tutor performance", () => {
  test("FPS idle and speaking, normal and 4x CPU throttle; heap; transfer size", async ({ app, mock }, info) => {
    const ui = new TutorUi(app);
    const t0 = Date.now();
    test.skip(!(await ui.open()), "tutor UI not integrated on this build");
    const openMs = Date.now() - t0;
    await expect(ui.stage).toBeVisible({ timeout: 30_000 });
    await app.waitForTimeout(3000); // let the 3D scene load
    const cdp = await app.context().newCDPSession(app);
    await cdp.send("Performance.enable");
    const result: Record<string, unknown> = { project: info.project.name, openMs, renderer: (await ui.stage.getAttribute("data-renderer")) ?? ((await ui.stage.locator("canvas").count()) ? "webgl" : "fallback") };
    result.idle = await sampleFps(app);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    result.idleThrottled4x = await sampleFps(app);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await app.evaluate(() => { (window as unknown as { __qa: { wordMs: number } }).__qa.wordMs = 500; });
    mock.replies[0] = { ...mock.replies[0], say: "Hello! I am Barfi, your English teacher. Today we will talk about your morning, your school and your favourite food. Are you ready to start?" };
    await ui.start();
    await expect.poll(async () => (await qaState(app)).speaking, { timeout: 20_000 }).toBe(true);
    result.speaking = await sampleFps(app, 3000);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    result.speakingThrottled4x = await sampleFps(app, 3000);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const m = await cdp.send("Performance.getMetrics");
    const metric = (n: string) => m.metrics.find((x) => x.name === n)?.value ?? 0;
    result.jsHeapMB = Math.round(metric("JSHeapUsedSize") / 1048576);
    result.domNodes = metric("Nodes");
    // what the page downloaded (3D model, textures, chunks)
    const res = await app.evaluate(() => (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).map((r) => ({ name: r.name.replace(location.origin, ""), kb: Math.round((r.encodedBodySize || r.transferSize) / 1024) })));
    result.totalKB = res.reduce((s, r) => s + r.kb, 0);
    result.biggest = res.sort((a, b) => b.kb - a.kb).slice(0, 8);
    mkdirSync("results", { recursive: true });
    writeFileSync(`results/perf-${info.project.name}.json`, JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
    // Software rendering floor: the tutor must stay interactive even here.
    expect((result.idle as Sample).fps).toBeGreaterThanOrEqual(15);
    expect((result.speaking as Sample).fps).toBeGreaterThanOrEqual(12);
  });
});
