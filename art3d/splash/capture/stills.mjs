import { chromium } from 'playwright'; import { serve } from './serve.mjs';
const srv = await serve(process.env.ROOT ?? '/workspace/work/barfi-splash/dist', 8815);
const out = process.argv[2];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, o] of [['reduced', { reducedMotion: 'reduce' }], ['dark', { colorScheme: 'dark' }], ['nowebgl', {}]]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block', ...o });
  const p = await ctx.newPage();
  if (name === 'nowebgl') await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
  await p.clock.install({ time: new Date('2026-12-21T12:00:00Z') });
  await p.clock.pauseAt(new Date('2026-12-21T12:00:00Z'));
  await p.goto('http://localhost:8815/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4000);
  await p.clock.runFor(2400);
  await p.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = 2400; } });
  await p.waitForTimeout(800);
  console.log(name, await p.evaluate(() => document.querySelector('#splash')?.className));
  await p.screenshot({ path: `${out}/splash-${name}.png` });
  await ctx.close();
}
await b.close(); srv.close();
