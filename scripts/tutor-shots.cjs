// Low-res phone screenshots of the voice tutor screens against `vite preview` (port 4173).
// The /api/tutor answers are mocked HERE ONLY (the preview has no serverless functions); the app itself never mocks.
// Usage: npx vite preview --port 4173 & node scripts/tutor-shots.cjs ; needs playwright-core (NODE_PATH) + its chromium.
const { chromium } = require("playwright-core");
const OUT = process.env.OUT || "shots";
const BASE = process.env.BASE || "http://localhost:4173/";
const now = () => Date.now();
const reply = (say, extra = {}) => ({ say, explain: null, correction: null, vocab: [], pronunciation: [], mood: "happy", levelHint: null, ...extra });

(async () => {
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, locale: "fa-AF", isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    localStorage.setItem("barfi-guest", JSON.stringify({ since: Date.now(), xp: 0, gemsEarned: 0, gemsSpent: 0, perfectLessons: 0, wordsLearned: 0, questsClaimed: 0, history: {} }));
    localStorage.setItem("barfi-progress", JSON.stringify({ state: { language: "fa", profile: { name: "Mina", level: null, reason: null, goal: 1 } }, version: 3 }));
    localStorage.setItem("barfi-tutor-settings", JSON.stringify({ muted: true, showTranscript: false }));
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message, (e.stack||"").split("\n").slice(0,3).join(" | ")));
  page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 1500)); });
  await page.route(/supabase\.co/, (r) => r.abort());
  let turn = 0;
  await page.route(/\/api\/tutor/, async (r) => {
    const req = r.request();
    if (req.method() === "GET") return r.fulfill({ json: { configured: true, tts: false, serverNow: now() } });
    const b = JSON.parse(req.postData() || "{}");
    const t = now();
    if (b.action === "start") return r.fulfill({ json: { token: "x.y", sessionId: "s1", startedAt: t - 75_000, deadline: t + 225_000, serverNow: t, reply: reply("Hi Mina! I'm Barfi. Let's chat in English for five minutes. What did you eat for breakfast today?") } });
    if (b.action === "turn") {
      turn++;
      return r.fulfill({ json: { serverNow: now(), deadline: t + 200_000, reply: reply("Bread and green tea sounds lovely! You can say: I ate bread and drank green tea. Do you drink tea every morning?", {
        mood: "encourage",
        correction: { said: "I eat bread and drink green tea yesterday", better: "I ate bread and drank green tea yesterday", why: "برای کاری که دیروز شد، فعل گذشته می‌آید: eat ← ate و drink ← drank.", kind: "grammar" },
        explain: turn > 1 ? "«ate» شکل گذشتهٔ «eat» است. وقتی از دیروز یا گذشته حرف می‌زنی، فعل را گذشته بگو." : null,
        vocab: [{ word: "breakfast", meaning: "صبحانه", example: "I eat breakfast at seven." }] }) } });
    }
    if (b.action === "review") return r.fulfill({ json: { review: {
      summary: "امروز خوب صحبت کردی و جمله‌هایت کامل بود. با فعل‌های گذشته کمی بیشتر تمرین کن.",
      wentWell: ["جواب‌هایت کامل و روشن بود", "واژهٔ breakfast را درست به کار بردی"],
      corrections: [{ said: "I eat bread and drink green tea yesterday", better: "I ate bread and drank green tea yesterday", why: "برای گذشته: ate و drank", kind: "grammar" }],
      vocab: [{ word: "breakfast", meaning: "صبحانه", example: "I eat breakfast at seven." }, { word: "lovely", meaning: "دوست‌داشتنی، خیلی خوب" }],
      pronunciation: [{ word: "three", tip: "برای th نوک زبان را میان دندان‌ها بگذار." }],
      nextPractice: "دربارهٔ آخر هفته‌ات با فعل‌های گذشته حرف بزن (went, saw, played).", score: 78, suggestedLevel: "beginner" } } });
    return r.fulfill({ status: 400, json: { error: "bad-action" } });
  });
  const shot = async (n) => { await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log("shot", n); };

  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForTimeout(7000);
  await page.screenshot({ path: `${OUT}/0-debug.png` });
  await page.locator(".nav-teacher:visible").first().click();
  await page.waitForSelector(".tutor-home", { timeout: 15000 });
  await page.waitForTimeout(3000);
  await shot("1-super-barfi-home");
  await page.locator(".th-start").click();
  await page.waitForSelector(".tutor-session");
  // let the 3D stage draw (SwiftShader is slow); falls through after 20 s with whatever is on screen
  await page.waitForSelector('[data-testid="tutor-stage"] canvas, [data-testid="tutor-stage"][data-renderer="webgl"]', { timeout: 20000 }).catch(() => console.log("no webgl stage yet"));
  await page.waitForTimeout(2500);
  console.log("stage renderer:", await page.locator('[data-testid="tutor-stage"]').first().getAttribute("data-renderer").catch(() => null));
  await shot("2-session-barfi-speaking");
  await page.waitForSelector(".ts-ready", { timeout: 10000 });
  if (!(await page.locator(".ts-type input").count())) await page.locator(".ts-controls .ts-btn").nth(2).click();
  await page.fill(".ts-type input", "I eat bread and drink green tea yesterday");
  await page.locator(".ts-type button").click();
  await page.waitForTimeout(250);
  await shot("3-session-thinking");
  await page.waitForSelector(".ts-ready", { timeout: 10000 });
  await page.locator(".ts-extras .btn").first().click();
  await page.waitForSelector(".ts-ready", { timeout: 10000 });
  await page.locator('.ts-btn[aria-pressed]').last().click(); // transcript
  await shot("4-session-correction-explain-transcript");
  await page.locator(".ts-end").click();
  await shot("5-end-confirm");
  await page.locator(".ts-confirm .btn.primary").click();
  await page.waitForSelector(".tr-head", { timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1200);
  await shot("6-review");
  await page.mouse.wheel(0, 700);
  await shot("7-review-more");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
