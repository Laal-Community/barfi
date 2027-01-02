// Admin › Discount codes on phones (360, 390, 430 px, RTL) and desktop, and a code's plan length (0026), in a real
// browser against the REAL migrations (fakeSupabase.ts). Screenshots go to results/durations/ (or PW_SHOTS).
// Checks: no card or page is wider than the screen, the stats are a 2-column grid on phones, Edit and Turn off are
// visible, the code name is cut and a tap shows it in full; the line says «۱۰۰٪ تخفیف · برفی پلاس · ۳۰ روز رایگان»;
// a learner who applies that code gets 30 days of Plus at once.
import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { seedScript } from "../fixtures/app";
import { FakeSupabase, USERS, type User } from "./fakeSupabase";

const SHOTS = process.env.PW_SHOTS ?? new URL("../results/durations/", import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const LONG = "NOWRUZ2027SPECIAL_OFFER-ALL";
let sb: FakeSupabase;
test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  sb = await new FakeSupabase().start();
  // a long code with some uses, so the stats and the name are realistic
  await sb.as(USERS.admin, "select public.admin_discount_save($1, 'percent', 20, array['super','plus'], 100, now() + interval '60 days', true, 'Nowruz', 'months', 3)", [LONG]);
  await sb.as(USERS.admin, "select public.admin_discount_save('OLDFREE', 'percent', 100, array['plus'], null, null, true, null, null, null)");
  await sb.as(USERS.sup, "select public.discount_apply($1, 'super')", [LONG]);
  await sb.as(USERS.admin, "select public.admin_super_add('super@e2e.af', 'paid', now() + interval '30 days', null, null, 'super')");
});

async function open(page: Page, u: User | null, path: string) {
  await page.addInitScript(seedScript({ language: "fa", extra: { freezes: 0 } }));
  await page.addInitScript(() => {
    localStorage.setItem("barfi.superRegion", "af");
    for (const k of Object.keys(localStorage)) if (k.startsWith("barfi-app-opens:")) localStorage.removeItem(k);
  });
  await sb.attach(page, u);
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost|sb\.e2e\.test)/, (r) => r.abort());
  await page.goto(path);
}
async function openCodes(page: Page) {
  await open(page, USERS.admin, "/?view=profile");
  await page.locator(".admin-link").click();
  await page.getByRole("radio", { name: "کدهای تخفیف" }).click();
  await expect(page.getByTestId("code-form")).toBeVisible();
}
/** Nothing in the code list is wider than its card, and the page never scrolls sideways. */
async function fits(page: Page) {
  const r = await page.evaluate(() => {
    const over: string[] = [];
    for (const card of document.querySelectorAll<HTMLElement>(".adm-code-card")) {
      const c = card.getBoundingClientRect();
      if (card.scrollWidth > card.clientWidth + 1) over.push(`${card.dataset.testid} scrolls`);
      for (const k of card.querySelectorAll<HTMLElement>("*")) {
        const b = k.getBoundingClientRect();
        if (b.width && (b.left < c.left - 1 || b.right > c.right + 1)) over.push(`${card.dataset.testid} ${k.className || k.tagName}`);
      }
      if (c.left < -1 || c.right > innerWidth + 1) over.push(`${card.dataset.testid} off screen`);
    }
    return { over, page: document.documentElement.scrollWidth, vw: innerWidth };
  });
  expect(r.over).toEqual([]);
  expect(r.page).toBeLessThanOrEqual(r.vw);
}

test("admin makes a 100% Plus code with 30 days; the line says it", async ({ page }) => {
  await openCodes(page);
  await page.getByTestId("code-code").fill("plus30free");
  await page.getByTestId("code-value").fill("100");
  await page.getByTestId("code-plan-super").uncheck();
  await expect(page.getByTestId("code-length-count")).toHaveValue("30");
  await page.getByTestId("code-save").click();
  await expect(page.getByTestId("code-note")).toHaveText("کد ذخیره شد.");
  await expect(page.getByTestId("code-line-PLUS30FREE")).toHaveText(/۱۰۰٪ تخفیف\s*·\s*برفی پلاس\s*·\s*۳۰ روز رایگان/);
  await expect(page.getByTestId("code-line-OLDFREE")).toContainText("مدت عادی (۳۰ روز)");
  await expect(page.getByTestId(`code-line-${LONG}`)).toContainText("۳ ماه");
  expect(await sb.as(null, "select grant_unit, grant_count from public.discount_codes where code = 'PLUS30FREE'")).toEqual([{ grant_unit: "days", grant_count: 30 }]);
});

test("phones 360 / 390 / 430 and desktop: cards fit, stats 2 columns, actions visible", async ({ page }, info) => {
  await openCodes(page);
  const widths = info.project.name === "desktop" ? [1366] : [360, 390, 430];
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: w > 1000 ? 900 : 860 });
    const card = page.getByTestId(`code-${LONG}`);
    await card.scrollIntoViewIfNeeded();
    await fits(page);
    const cols = await page.getByTestId(`code-stats-${LONG}`).evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(" ").length);
    expect(cols).toBe(w >= 560 ? 3 : 2);
    for (const b of await page.getByTestId(`code-actions-${LONG}`).locator("button").all()) await expect(b).toBeInViewport();
    await card.screenshot({ path: `${SHOTS}/codes-card-${w}.png` });
    await page.screenshot({ path: `${SHOTS}/codes-page-${w}.png`, fullPage: true });
    if (w === 360) {
      await page.getByTestId("code-form").screenshot({ path: `${SHOTS}/codes-form-360.png` });
      const name = page.getByTestId(`code-name-${LONG}`);
      const cut = await name.locator("strong").evaluate((e) => e.scrollWidth > e.clientWidth);
      expect(cut).toBe(true); // the long name is cut with an ellipsis…
      await name.click();
      await expect(name).toHaveClass(/full/); // …and a tap shows it in full
      await fits(page);
      await card.screenshot({ path: `${SHOTS}/codes-card-360-tapped.png` });
    }
  }
});

test("a learner applies the 100% Plus code: 30 days of Plus at once", async ({ page }, info) => {
  test.skip(info.project.name === "desktop", "once is enough (the code is then used)");
  await page.setViewportSize({ width: 390, height: 860 });
  await open(page, USERS.free, "/?view=super");
  await page.getByTestId("plan-plus").click();
  await page.locator("summary", { hasText: /کد/ }).first().click();
  await page.getByTestId("discount-input").fill("plus30free");
  await page.getByTestId("discount-apply").click();
  await expect(page.getByTestId("discount-granted")).toContainText("برفی پلاس");
  await expect(page.getByTestId("plus-active")).toBeVisible();
  const r = await sb.as<{ d: number }>(null, `select round(extract(epoch from barfi_plus_until - now()) / 86400)::int as d from public.entitlements where user_id = '${USERS.free.id}'`);
  expect(r).toEqual([{ d: 30 }]);
  await page.getByTestId("discount-box").screenshot({ path: `${SHOTS}/buy-free-code-granted-390.png` });
});
