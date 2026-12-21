// Nav bar screenshots + a short slide video. usage: node navshots.mjs <outdir> [theme]
import { chromium } from 'playwright'; import fs from 'fs'; import { serve } from './serve.mjs';
const out = process.argv[2], theme = process.argv[3] || 'light';
fs.mkdirSync(out, { recursive: true });
const srv = await serve('/workspace/work/splash3d/dist-local', 8812);
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const seed = { state: { language: 'fa', course: 'en', completed: ['en-greetings'], xp: 260, streak: { count: 3, last: day(-1) }, history: {}, profile: { name: 'Mina', level: 0, reason: 0, goal: 1 }, sound: false, haptics: false, themeMode: theme, streakShown: '' }, version: 3 };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'fa-AF', reducedMotion: process.env.VIDEO ? 'no-preference' : 'reduce',
  recordVideo: process.env.VIDEO ? { dir: out + '/raw', size: { width: 390, height: 844 } } : undefined });
await ctx.addInitScript((s) => { localStorage.setItem('barfi-progress', JSON.stringify(s)); }, seed);
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.goto('http://localhost:8812/', { waitUntil: 'domcontentloaded' });
await p.waitForSelector('.bottomnav.bn-ready', { timeout: 40000 });
await p.waitForFunction(() => !document.getElementById('splash'), null, { timeout: 20000 });
await p.waitForTimeout(800);
const ids = ['learn', 'practice', 'community', 'teacher', 'profile'];
const clip = { x: 0, y: 844 - 130, width: 390, height: 130 };
await p.screenshot({ path: `${out}/nav-${theme}-full.png` });
for (const id of process.env.VIDEO ? ['practice', 'community', 'profile', 'teacher', 'learn'] : ids) {
  await p.click(`.bottomnav .nav-${id}`);
  await p.waitForTimeout(process.env.VIDEO ? 1100 : 500);
  if (!process.env.VIDEO) await p.screenshot({ path: `${out}/nav-${theme}-${id}.png`, clip });
}
console.log(JSON.stringify(await p.evaluate(() => { const n = document.querySelector('.bottomnav'); const r = n.getBoundingClientRect(); return { nx: n.style.getPropertyValue('--nx'), r: [r.x, r.y, r.width, r.height], dir: getComputedStyle(n).direction }; })));
await ctx.close(); await b.close(); srv.close();
