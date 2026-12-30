// The public certificate check (public/verify/index.html, https://barfiaf.vercel.app/verify/<ID>): no sign-in, asks
// public.verify_certificate with the site's public key, and shows valid / revoked / not found / couldn't check, in Dari,
// Pashto or English. Text from the server only ever goes in as text.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
// @ts-expect-error jsdom ships no type declarations (and @types/jsdom is not a dependency)
import { JSDOM, VirtualConsole } from "jsdom";
import { swNavigateDenylist } from "../build/swDenylist";
import { staticPageOf } from "./staticPageGuard";
import { fontNames, rewriteFontUrls, VERIFY_FONTS_FILE } from "../build/verifyFonts";

const PAGE = readFileSync(resolve(process.cwd(), "public/verify/index.html"), "utf8");
const VERCEL = JSON.parse(readFileSync(resolve(process.cwd(), "vercel.json"), "utf8")) as { rewrites: { source: string; destination: string }[] };
const CFG = { url: "https://demo.supabase.co", key: "sb_publishable_demo_key_1234567890" };
const ID = "K7QM3XRT9PWDHB2F";
const VALID = { status: "valid", id: ID, name: "Wali M Minanak", track: "en:a1", names: { fa: "زبان انگلیسی · A1", ps: "انګلیسي ژبه · A1", en: "English A1" },
  issued_on: "2026-12-29", cert_no: "BRF-K7QM-3XRT", revoked_on: null, super: true };

type Opts = { answer?: unknown; status?: number; throws?: boolean; cfg?: typeof CFG | null; language?: string; fetched?: { url: string; init: RequestInit }[] };
function open(url: string, o: Opts = {}) {
  const dom = new JSDOM(PAGE, { url, runScripts: "dangerously", virtualConsole: new VirtualConsole(),
    beforeParse: (w: Window & { BARFI_INVITE_CFG?: unknown }) => {
      Object.defineProperty(w.navigator, "language", { value: o.language ?? "fa-AF" });
      Object.defineProperty(w.navigator, "languages", { value: [o.language ?? "fa-AF"] });
      w.BARFI_INVITE_CFG = o.cfg === undefined ? CFG : o.cfg;
      Object.defineProperty(w, "fetch", { value: (u: string, init: RequestInit) => {
        o.fetched?.push({ url: u, init });
        if (o.throws) return Promise.reject(new TypeError("Failed to fetch"));
        return Promise.resolve({ ok: (o.status ?? 200) < 400, status: o.status ?? 200, json: () => Promise.resolve(o.answer ?? VALID) });
      } });
    } });
  const d = dom.window.document;
  const $ = (id: string) => d.getElementById(id)!;
  return { w: dom.window, d, $, text: (id: string) => $(id).textContent ?? "", shown: (id: string) => !$(id).hidden };
}
const tick = () => new Promise((r) => setTimeout(r, 20));

describe("certificate verify page (public/verify/index.html)", () => {
  it("asks the server with the public key and shows a valid certificate with its details and the Super badge", async () => {
    const fetched: { url: string; init: RequestInit }[] = [];
    const p = open("https://barfiaf.vercel.app/verify/k7qm-3xrt-9pwd-hb2f", { fetched });
    expect(p.shown("loading")).toBe(true);
    await tick();
    expect(fetched[0].url).toBe("https://demo.supabase.co/rest/v1/rpc/verify_certificate");
    expect(JSON.parse(String(fetched[0].init.body))).toEqual({ p_id: ID });
    expect((fetched[0].init.headers as Record<string, string>).apikey).toBe(CFG.key);
    expect(p.$("result").className).toContain("valid");
    expect(p.text("statusTitle")).toBe("این گواهی‌نامه معتبر است");
    expect(p.text("name")).toBe("Wali M Minanak");
    expect(p.text("course")).toBe("زبان انگلیسی · A1");
    expect(p.text("date")).toBe("۲۹ دسمبر ۲۰۲۶");
    expect(p.text("no")).toBe("BRF-K7QM-3XRT");
    expect(p.text("vid")).toBe("K7QM-3XRT-9PWD-HB2F");
    const badge = p.d.querySelector("#badge .super-badge")!;
    expect(badge.getAttribute("role")).toBe("img");
    expect(badge.getAttribute("aria-label")).toBe("سوپر برفی");
    expect(p.d.documentElement.dir).toBe("rtl");
  });

  it("no badge when the learner is not Super now", async () => {
    const p = open(`https://barfiaf.vercel.app/verify/${ID}`, { answer: { ...VALID, super: false } });
    await tick();
    expect(p.d.querySelector("#badge .super-badge")).toBeNull();
  });

  it("speaks Pashto and English (by ?lang= or the browser), and switches on a tap", async () => {
    const ps = open(`https://barfiaf.vercel.app/verify/${ID}?lang=ps`);
    await tick();
    expect(ps.text("statusTitle")).toBe("دا سند معتبر دی");
    expect(ps.text("course")).toBe("انګلیسي ژبه · A1");
    const en = open(`https://barfiaf.vercel.app/verify/${ID}`, { language: "en-US" });
    await tick();
    expect(en.text("statusTitle")).toBe("This certificate is valid");
    expect(en.text("date")).toBe("December 29, 2026");
    expect(en.d.documentElement.dir).toBe("ltr");
    (en.d.querySelector('[data-lang="fa"]') as HTMLButtonElement).click();
    expect(en.text("statusTitle")).toBe("این گواهی‌نامه معتبر است");
    expect(en.w.location.search).toBe("?lang=fa");
  });

  it("shows a revoked certificate as revoked, with no badge", async () => {
    const p = open(`https://barfiaf.vercel.app/verify/${ID}?lang=en`, { answer: { ...VALID, status: "revoked", revoked_on: "2026-12-30" } });
    await tick();
    expect(p.$("result").className).toContain("revoked");
    expect(p.text("statusTitle")).toBe("This certificate was revoked");
    expect(p.shown("rowRevoked")).toBe(true);
    expect(p.text("revoked")).toBe("December 30, 2026");
    expect(p.d.querySelector("#badge .super-badge")).toBeNull();
  });

  it("an unknown or malformed id is 'not found' (a malformed one is not even sent)", async () => {
    const p = open(`https://barfiaf.vercel.app/verify/${ID}?lang=en`, { answer: { status: "not_found" } });
    await tick();
    expect(p.text("statusTitle")).toBe("No certificate has this ID");
    expect(p.shown("rowName")).toBe(false);
    const fetched: { url: string; init: RequestInit }[] = [];
    const bad = open("https://barfiaf.vercel.app/verify/hello?lang=en", { fetched });
    await tick();
    expect(fetched.length).toBe(0);
    expect(bad.text("statusTitle")).toBe("No certificate has this ID");
  });

  it("offline or the server failing: 'couldn't check' with a retry, never 'invalid'", async () => {
    const p = open(`https://barfiaf.vercel.app/verify/${ID}?lang=en`, { throws: true });
    await tick();
    expect(p.$("result").className).toContain("error");
    expect(p.shown("retry")).toBe(true);
    const q = open(`https://barfiaf.vercel.app/verify/${ID}?lang=en`, { status: 500 });
    await tick();
    expect(q.$("result").className).toContain("error");
    const r = open(`https://barfiaf.vercel.app/verify/${ID}?lang=en`, { cfg: null });
    await tick();
    expect(r.$("result").className).toContain("error");
  });

  it("puts the server's text in as text only", async () => {
    const p = open(`https://barfiaf.vercel.app/verify/${ID}`, { answer: { ...VALID, name: '<img src=x onerror="window.pwned=1">' } });
    await tick();
    expect(p.text("name")).toBe('<img src=x onerror="window.pwned=1">');
    expect(p.d.querySelector("#name img")).toBeNull();
  });

  it("/verify alone shows only the box; a wrong id is refused before leaving the page", () => {
    const p = open("https://barfiaf.vercel.app/verify");
    expect(p.shown("result")).toBe(false);
    (p.$("input") as HTMLInputElement).value = "nope";
    p.$("form").dispatchEvent(new p.w.Event("submit", { cancelable: true }));
    expect(p.shown("bad")).toBe(true);
    expect(p.w.location.pathname).toBe("/verify");
    // The page reads an id typed any way, Persian digits included, like the app (lib/certVerify normVerifyId).
    const v = p.w.BARFI_VERIFY;
    expect(v.norm("k7qm 3xrt ۹pwd hb2f")).toBe("K7QM3XRT9PWDHB2F");
    expect(v.norm("https://barfiaf.vercel.app/verify/K7QM-3XRT-9PWD-HB2F")).toBe(ID);
    expect(v.pretty(ID)).toBe("K7QM-3XRT-9PWD-HB2F");
  });

  it("is reachable: Vercel sends /verify and /verify/<id> to it, and the service worker lets it through", () => {
    const to = (src: string) => VERCEL.rewrites.find((r) => r.source === src)?.destination;
    expect(to("/verify")).toBe("/verify/index.html");
    expect(to("/verify/:id")).toBe("/verify/index.html");
    const deny = swNavigateDenylist("/", ["verify"]);
    expect(deny.some((r) => r.test("/verify/K7QM-3XRT-9PWD-HB2F"))).toBe(true);
    expect(staticPageOf("/verify/K7QM-3XRT-9PWD-HB2F")).toBe("verify");
    const viteConfig = readFileSync(resolve(process.cwd(), "vite.config.ts"), "utf8");
    expect(viteConfig).toMatch(/"i", "verify", "\.well-known"/);
  });
  it("uses the app's own font: links the build's Vazirmatn CSS and sets no system font first", () => {
    expect(PAGE).toContain(`<link rel="stylesheet" href="/${VERIFY_FONTS_FILE}">`);
    expect(PAGE).toMatch(/body \{\s*font-family: "Vazirmatn Variable", "Vazirmatn", system-ui, sans-serif;/);
    expect(PAGE).not.toMatch(/monospace|Tahoma/);
    const css = readFileSync(resolve(process.cwd(), "node_modules/@fontsource-variable/vazirmatn/wght.css"), "utf8");
    expect(fontNames(css)).toEqual(expect.arrayContaining(["vazirmatn-arabic-wght-normal.woff2", "vazirmatn-latin-wght-normal.woff2"]));
    const out = rewriteFontUrls(css, (n) => `/assets/${n.replace(".woff2", "-abc.woff2")}`);
    expect(out).toContain("url(/assets/vazirmatn-arabic-wght-normal-abc.woff2)");
    expect(out).not.toContain("./files/");
    expect(out).toContain("font-family: 'Vazirmatn Variable'");
  });
});
