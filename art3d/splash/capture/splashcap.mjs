// usage: node splashcap.mjs <url> <outdir> [seconds=4.2] [fps=30] [scheme=light]
import { chromium } from 'playwright'; import fs from 'fs'; import { serve } from './serve.mjs';
const srv = await serve(process.env.ROOT ?? '/workspace/work/barfi-splash/dist', 8811);
const [url, out, secs = '4.2', fps = '30', scheme = 'light'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +(process.env.VW ?? 390), height: +(process.env.VH ?? 844) }, deviceScaleFactor: +(process.env.DPR ?? 2), serviceWorkers: 'block', colorScheme: scheme, hasTouch: (process.env.VW ?? 390) < 700, isMobile: (process.env.VW ?? 390) < 700 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.clock.install({ time: new Date('2026-12-21T12:00:00Z') });
await p.clock.pauseAt(new Date('2026-12-21T12:00:00Z'));
console.log('goto'); await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }); console.log('loaded');
try { await p.waitForFunction(() => document.querySelector('#splash')?.classList.contains('sp-live'), null, { timeout: 25000 }); } catch { console.log('NO sp-live; classes:', await p.evaluate(() => document.querySelector('#splash')?.className)); }
const t0 = await p.evaluate(() => performance.now());
console.log('live at fake', t0);
const n = Math.round(+secs * +fps), dt = 1000 / +fps;
const S = +(process.env.START ?? 0), E = +(process.env.END ?? n);
for (let i = 0; i < Math.min(n, E); i++) {
  const t = i * dt;
  await p.evaluate((ms) => { const seen = (window.__seen ??= new WeakMap()); for (const a of document.getAnimations()) { if (!seen.has(a)) seen.set(a, a instanceof CSSAnimation && ms < 50 ? 0 : ms); a.pause(); a.currentTime = ms - seen.get(a); } }, t);
  if (i < S) { await p.clock.runFor(dt); continue; }
  await p.screenshot({ path: `${out}/f${String(i).padStart(4, '0')}.png` });
  await p.clock.runFor(dt);
}
console.log('ERRORS', JSON.stringify(errs.slice(0, 10)));
await b.close(); srv.close();
