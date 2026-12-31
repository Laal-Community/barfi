// Barfi Plus, discount codes, plan badges, plan shields and the Super link in a real browser, against the REAL
// migrations (fakeSupabase.ts). Serial: an admin makes a code, a learner buys Plus with it, the admin activates the
// paid Plus and sees the code's stats; Plus limits, badges and shields are then checked for Plus, Super and free.
import { test, expect, type Page } from "@playwright/test";
import { seedScript } from "../fixtures/app";
import { FakeSupabase, USERS, type User } from "./fakeSupabase";

let sb: FakeSupabase;
test.describe.configure({ mode: "serial" });
test.beforeAll(async () => { sb = await new FakeSupabase().start(); });

async function open(page: Page, u: User | null, path = "/", lang: "fa" | "ps" | "en" = "fa") {
  await page.addInitScript(seedScript({ language: lang as "fa", extra: { freezes: 0 } }));
  await page.addInitScript(() => {
    localStorage.setItem("barfi.superRegion", "af");
    // Every load counts as the first opening, so the Super link announcement (due on openings 1, 4, 7, ...) is
    // always due for non-Super learners, however often the app reloaded itself before.
    for (const k of Object.keys(localStorage)) if (k.startsWith("barfi-app-opens:")) localStorage.removeItem(k);
  });
  await sb.attach(page, u);
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost|sb\.e2e\.test)/, (r) => r.abort());
  await page.goto(path);
}
const nav = (page: Page, id: string) => page.locator(`.nav-${id}`).locator("visible=true").first();
const progress = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("barfi-progress") ?? "{}").state ?? {});
const grant = (email: string, plan: string, kind = "gift", amount: number | null = null) =>
  sb.as(USERS.admin, "select public.admin_super_add($1, $2, now() + interval '30 days', $3, null, $4)", [email, kind, amount, plan]);

test("admin makes a discount code in Admin › Discount codes", async ({ page }) => {
  await open(page, USERS.admin, "/?view=profile");
  await page.locator(".admin-link").click();
  await page.getByRole("radio", { name: "کدهای تخفیف" }).click();
  await page.getByTestId("code-code").fill("nowruz20");
  await page.getByTestId("code-value").fill("20");
  await page.getByTestId("code-max").fill("100");
  await page.getByTestId("code-save").click();
  await expect(page.getByTestId("code-note")).toHaveText("کد ذخیره شد.");
  await expect(page.getByTestId("code-NOWRUZ20")).toBeVisible();
  await expect(page.getByTestId("code-stats-NOWRUZ20").getByTestId("stat-uses")).toHaveText("۰");
  const rows = await sb.as(null, "select code, kind, value::int as value, plans, max_uses, active from public.discount_codes");
  expect(rows).toContainEqual({ code: "NOWRUZ20", kind: "percent", value: 20, plans: ["plus", "super"], max_uses: 100, active: true });
});

test("a learner buys Plus with the code: new price, WhatsApp message carries the code", async ({ page }) => {
  await open(page, USERS.buyer, "/?view=super");
  await page.getByTestId("plan-plus").click();
  await expect(page.getByTestId("plus-details")).toContainText("روزی ۱۵ پیام");
  await expect(page.getByTestId("plus-ads")).toBeVisible();
  await page.getByTestId("discount-input").fill("nowruz20");
  await page.getByTestId("discount-apply").click();
  await expect(page.getByTestId("discount-applied")).toContainText("NOWRUZ20");
  await expect(page.getByTestId("price-now")).toContainText("۳۹");
  await expect(page.getByTestId("price-old")).toContainText("۴۹");
  const wa = await page.getByTestId("super-whatsapp").getAttribute("href");
  expect(decodeURIComponent(wa!.split("?text=")[1])).toContain("NOWRUZ20");
  expect(decodeURIComponent(wa!)).toContain(USERS.buyer.email);
  const r = await sb.as(null, "select code, plan, final_afn::int as final, status from public.discount_redemptions");
  expect(r).toEqual([{ code: "NOWRUZ20", plan: "plus", final: 39, status: "applied" }]);
  // a wrong code says why and keeps the price
  await page.getByTestId("discount-remove").click();
  await page.getByTestId("discount-input").fill("NOPE99");
  await page.getByTestId("discount-apply").click();
  await expect(page.getByTestId("discount-error")).toHaveText("این کد وجود ندارد.");
  await expect(page.getByTestId("price-now")).toContainText("۴۹");
});

test("admin activates the paid Plus and sees the code's stats", async ({ page }) => {
  await open(page, USERS.admin, "/?view=profile");
  await page.locator(".admin-link").click();
  await page.getByRole("radio", { name: "سوپر برفی" }).click();
  const form = page.getByTestId("super-add");
  await form.locator('input[type="email"]').fill(USERS.buyer.email);
  await form.locator('input[name="super-plan"][value="plus"]').check();
  await form.locator('input[name="super-kind"][value="paid"]').check();
  await page.getByTestId("super-count").fill("1");
  await form.getByRole("button", { name: "افزودن کاربر سوپر" }).click();
  await expect(page.getByText("کد NOWRUZ20 برای این کاربر پرداخت‌شده ثبت شد (۳۹ افغانی).")).toBeVisible();
  await page.getByRole("radio", { name: "کدهای تخفیف" }).click();
  const st = page.getByTestId("code-stats-NOWRUZ20");
  await expect(st.getByTestId("stat-uses")).toHaveText("۱");
  await expect(st.getByTestId("stat-users")).toHaveText("۱");
  await expect(st.getByTestId("stat-discount")).toHaveText("۱۰");
  await expect(st.getByTestId("stat-revenue")).toHaveText("۳۹");
  await expect(st.getByTestId("stat-last")).not.toHaveText("هنوز نه");
});

test("the Plus learner: Plus limits on the Super Barfi tab, 60 energy, gray badge, 1 shield, still sees the Super link", async ({ page }) => {
  await open(page, USERS.buyer);
  await expect.poll(async () => (await progress(page)).barfiPlusUntil ?? 0, { timeout: 45_000 }).toBeGreaterThan(Date.now());
  await expect.poll(async () => (await progress(page)).freezes, { timeout: 45_000 }).toBe(1);
  await expect(page.locator(".energy-stat").first()).toHaveAttribute("title", /۶۰/);
  // Plus is not Super, so the Super link announcement still opens; close it before moving on
  await expect(page.locator(".super-announce")).toBeVisible({ timeout: 45_000 });
  await page.locator(".super-announce .pa-later").click();
  await expect(page.locator(".super-announce")).toHaveCount(0);
  await nav(page, "teacher").click();
  await expect(page.getByTestId("tutor-free-left")).toHaveText("پلاس: امروز ۲ تماس مانده");
  await expect(page.getByTestId("tutor-screen")).toContainText("۵ دقیقه");
  await page.getByTestId("super-tab-text").click();
  await expect(page.getByTestId("chat-free-left")).toHaveText("پلاس: امروز ۱۵ پیام مانده");
  await nav(page, "profile").click();
  await expect(page.locator("[data-plus-badge]").first()).toBeVisible();
  await expect(page.locator("[data-super-badge]")).toHaveCount(0);
  await page.reload();
  await expect.poll(async () => (await progress(page)).freezes, { timeout: 45_000 }).toBe(1); // once per period
});

test("a Super learner: 2 shields once, blue badge, no counters, and NO Super link or announcement anywhere", async ({ page }) => {
  await grant(USERS.sup.email, "super");
  await open(page, USERS.sup);
  await expect.poll(async () => (await progress(page)).freezes, { timeout: 45_000 }).toBe(2);
  await page.waitForTimeout(2500); // the announcement would open about 1.2 s after the home screen settles
  await expect(page.locator(".super-announce")).toHaveCount(0);
  await expect(page.locator(".super-invite")).toHaveCount(0);
  await nav(page, "teacher").click();
  await expect(page.getByTestId("tutor-screen")).toBeVisible();
  await expect(page.getByTestId("tutor-free-left")).toHaveCount(0);
  await expect(page.locator(".super-invite")).toHaveCount(0);
  await nav(page, "profile").click();
  await expect(page.locator("[data-super-badge]").first()).toBeVisible();
  await expect(page.locator(".super-invite")).toHaveCount(0);
  await page.goto("/?view=super");
  await expect(page.getByTestId("super-active")).toBeVisible();
  await expect(page.locator(".super-invite")).toHaveCount(0);
  await expect(page.getByTestId("super-details")).not.toContainText(/[0-9۰-۹]/);
  await page.reload();
  await expect.poll(async () => (await progress(page)).freezes, { timeout: 45_000 }).toBe(2);
});

test("a free learner: no badge, free counters, and the Super link announcement", async ({ page }) => {
  await open(page, USERS.free);
  await expect(page.locator(".super-announce")).toBeVisible({ timeout: 45_000 });
  await expect(page.locator(".super-announce")).toContainText("لینک سوپر");
  await page.keyboard.press("Escape");
  await nav(page, "profile").click();
  await expect(page.locator("[data-super-badge], [data-plus-badge]")).toHaveCount(0);
  expect((await progress(page)).freezes).toBe(0);
  await nav(page, "teacher").click();
  await expect(page.getByTestId("tutor-free-left")).toHaveText("رایگان: امروز ۱ تماس مانده");
});

test("the shop sells shields at the new prices (100 and 240 gems)", async ({ page }) => {
  await open(page, USERS.free);
  const grid = page.locator(".shop-grid").first();
  const announce = page.locator(".super-announce"); // free learners may get the Super link announcement over the home screen
  await expect(async () => {
    if (await announce.count()) await announce.locator(".pa-later").click({ timeout: 3_000 });
    await page.locator(".energy-stat").locator("visible=true").first().click({ timeout: 3_000 });
    await expect(grid).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 60_000 });
  await expect(grid).toContainText("۱۰۰");
  await expect(grid).toContainText("۲۴۰");
  await expect(grid).not.toContainText(/(^|\D)(۷۵|۱۸۰)(\D|$)/);
  await expect(grid).not.toContainText(/(^|\D)۵۰(\D|$)/);
});
