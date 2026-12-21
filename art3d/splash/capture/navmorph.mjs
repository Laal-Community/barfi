// Frame-by-frame capture of the tab bar's liquid morph and snow fall (virtual clock: every frame is exactly 1/60 s of
// app time, however long the screenshot takes, so the video is perfectly smooth).
// usage: node navmorph.mjs <dist> <outdir> <switches> [slow=1] [theme=light] [dir=rtl] [winterOff=0]
//   switches: comma list of tab ids, e.g. "learn>practice,practice>community" (the first tab is opened without capture)
//   slow: 1 = real time, 5 = five times slower (each video frame advances 1/300 s)
import { chromium } from 'playwright'; import fs from 'fs'; import { serve } from './serve.mjs';
const [dist, out, sw, slowS = '1', theme = 'light', dir = 'rtl'] = process.argv.slice(2);
const slow = Number(slowS), HOLD_MS = Number(process.env.HOLD_MS || 1500), LEAD_MS = Number(process.env.LEAD_MS || 120);
const switches = sw.split(',').map((s) => s.split('>'));
fs.mkdirSync(out, { recursive: true });
let n = Number(process.env.START || fs.readdirSync(out).filter((f) => /\.(png|jpg)$/.test(f)).length);
const port = 8830 + Math.floor(Math.random() * 100);
const srv = await serve(dist, port);
const day = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString('en-CA'); };
const seed = { state: { language: 'fa', course: 'en', completed: ['en-greetings'], xp: 260, streak: { count: 3, last: day(-1) }, history: {}, profile: { name: 'Mina', level: 0, reason: 0, goal: 1 }, sound: false, haptics: false, themeMode: theme, streakShown: day(0) }, version: 3 };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const W = 390, H = 844, DPR = Number(process.env.DPR || 3);
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'fa-AF', reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' });
await ctx.addInitScript((s) => {
  localStorage.setItem('barfi-progress', JSON.stringify(s));
  const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance);
  let v = null, q = [], id = 1e6;
  window.__vstart = () => { v = now(); };
  window.__vstep = (ms) => { v += ms; const c = q; q = []; for (const f of c) { try { f(v); } catch (e) { console.error(e); } } };
  window.requestAnimationFrame = (cb) => (v === null ? raf(cb) : (q.push(cb), ++id));
  const caf = window.cancelAnimationFrame.bind(window);
  window.cancelAnimationFrame = (i) => (i > 1e6 ? (q = q.filter((_, k) => k !== i)) : caf(i));
  performance.now = () => (v === null ? now() : v);
}, seed);
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' });
await p.waitForSelector('.bottomnav.bn-ready', { timeout: 40000 });
await p.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 30000 });
await p.evaluate(() => document.querySelectorAll('.modal, .sheet-backdrop, .toast').forEach((e) => e.remove()));
if (dir === 'ltr') await p.evaluate(() => { document.documentElement.dir = 'ltr'; for (const e of document.querySelectorAll('[dir]')) e.setAttribute('dir', 'ltr'); });
const tap = (id) => p.evaluate((id) => document.querySelector(`.bottomnav .nav-${id}`).click(), id);
await tap(switches[0][0]);
await p.waitForTimeout(1500);
if (!process.env.KEEP_MAIN) await p.evaluate(() => { for (const e of document.querySelectorAll('.main, canvas:not(.bn-snow), .rail, .topbar')) e.style.display = 'none'; });
if (process.env.HIDE_BLOB) await p.evaluate(() => { for (const e of document.querySelectorAll('.bn-blob, .bn-ics, .bn-shadow')) e.style.visibility = 'hidden'; });
await p.evaluate(() => window.__vstart());
if (process.env.BENCH) { let t=Date.now(); for (let i=0;i<20;i++) await p.evaluate((ms) => window.__vstep(ms), 16); console.log('step', (Date.now()-t)/20); t=Date.now(); for (let i=0;i<10;i++) await p.screenshot({ path: '/tmp/b.png', clip: { x: 0, y: H - 150, width: W, height: 150 } }); console.log('png', (Date.now()-t)/10); t=Date.now(); for (let i=0;i<10;i++) await p.screenshot({ path: '/tmp/b.jpg', type:'jpeg', quality: 92, clip: { x: 0, y: H - 150, width: W, height: 150 } }); console.log('jpg', (Date.now()-t)/10); process.exit(0); }
const clip = { x: 0, y: H - 150, width: W, height: 150 };
const frameMs = 1000 / 60 / slow;
const EVERY = Number(process.env.EVERY || 1), JPG = !process.env.PNG; let k = 0;
const shot = async () => { if (k++ % EVERY) return; await p.screenshot({ path: `${out}/f${String(n++).padStart(5, '0')}.${JPG ? 'jpg' : 'png'}`, clip, animations: 'allow', ...(JPG ? { type: 'jpeg', quality: 93 } : {}) }); };
for (let i = 0; i < Math.round(LEAD_MS * 60 / 1000); i++) { await p.evaluate((ms) => window.__vstep(ms), frameMs); await shot(); }
for (const [, to] of switches) {
  await tap(to);
  await p.waitForTimeout(40);
  const frames = Math.round(HOLD_MS / frameMs);
  for (let i = 0; i < frames; i++) { await p.evaluate((ms) => window.__vstep(ms), frameMs); await shot(); }
}
console.log('frames', n, JSON.stringify(await p.evaluate(() => { const nv = document.querySelector('.bottomnav'); return { dir: getComputedStyle(nv).direction, w: nv.clientWidth, winter: !!document.querySelector('.season-winter') }; })));
await ctx.close(); await b.close(); srv.close();
