// The public /super page (./render.ts): its price, links, search metadata and structured data.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderSuperPage } from "./render";
import { CONTACT, SUPER_PRICE_AFN } from "./content";
import * as plan from "../lib/superPlan";
import { PAY_PRICES } from "../lib/pay";

const html = renderSuperPage({ base: "/" });

describe("/super page", () => {
  it("shows 99 AFN everywhere: the page, the app's Buy Super screen and HesabPay's shown price", () => {
    expect(SUPER_PRICE_AFN).toBe(99);
    expect(plan.SUPER_PRICE_AFN).toBe(99);
    expect(PAY_PRICES.plus30).toBe(99);
    expect(html).toContain("<b>۹۹</b>");
    expect(html).toContain('<meta property="product:price:amount" content="99">');
    expect(html).not.toMatch(/(۱۰۰|100|۵۰|\b50) ?(افغانی|افغانۍ|AFN)/);
  });
  it("has a canonical address, a share image and a search title with the name and the price", () => {
    expect(html).toContain('<link rel="canonical" href="https://barfiaf.vercel.app/super">');
    expect(html).toContain('content="https://barfiaf.vercel.app/img/og-super.png"');
    expect(html).toMatch(/<title>سوپر برفی \(Barfi Super\) \| ۹۹ افغانی/);
  });
  it("structured data parses: WebPage, BreadcrumbList, Product with a 99 AFN offer, FAQPage", () => {
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)![1]);
    const types = ld["@graph"].map((g: { "@type": string }) => g["@type"]);
    expect(types).toEqual(["WebPage", "BreadcrumbList", "Product", "FAQPage"]);
    const product = ld["@graph"][2];
    expect(product.offers).toMatchObject({ price: "99", priceCurrency: "AFN" });
  });
  it("opens the app on Buy Super, links back to /download, and uses the app's contact numbers", () => {
    expect(html).toContain('href="/?view=super"');
    expect(html).toContain('href="/download"');
    expect(renderSuperPage({ base: "/", lang: "ps" })).toContain('href="/download/ps"');
    expect(renderSuperPage({ base: "/", lang: "en" })).toContain('<link rel="canonical" href="https://barfiaf.vercel.app/super/en">');
    expect(CONTACT.phone).toBe(plan.SUPER_CONTACT_PHONE);
    expect(CONTACT.whatsapp).toBe(plan.SUPER_WHATSAPP_URL);
    expect(CONTACT.iranWhatsapp).toBe(plan.SUPER_IRAN_WHATSAPP_URL);
    expect(CONTACT.email).toBe(plan.SUPPORT_EMAIL);
  });
  it("is served as its own page on Vercel and linked from the home page", () => {
    const v = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
    expect(v.rewrites).toContainEqual({ source: "/super", destination: "/super/index.html" });
    expect(v.rewrites).toContainEqual({ source: "/super/ps", destination: "/super/ps/index.html" });
    expect(readFileSync(new URL("../../index.html", import.meta.url), "utf8")).toContain('href="%BASE_URL%super"');
  });
  it("shows Barfi Plus beside Super: 49 AFN, its limits, and that it keeps ads (Super's limits still not shown)", () => {
    expect(html).toContain("برفی پلاس");
    expect(html).toContain("۴۹ افغانی برای ۳۰ روز");
    expect(html).toContain("روزی ۱۵ پیام");
    expect(html).toContain("برفی پلاس تبلیغات را برنمی‌دارد.");
    const en = renderSuperPage({ base: "/", lang: "en" });
    expect(en).toContain("49 AFN for 30 days"); expect(en).toContain("2x energy (60 instead of 30)");
    const superCard = html.match(/<div class="card plan super">(.*?)<\/div>/s)![1];
    expect(superCard.replace(/<[^>]+>/g, " ")).not.toMatch(/[0-9۰-۹]/);
  });
});
