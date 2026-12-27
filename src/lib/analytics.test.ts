// @vitest-environment jsdom
// Google Analytics (lib/analytics.ts): one script, clean page views, no personal data, silent offline.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GA_MEASUREMENT_ID, initAnalytics, resetAnalyticsForTests, safeScreen, screenLocation, trackScreen, analyticsEnabled } from "./analytics";

const events = () => (window.dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>));
const pageViews = () => events().filter((e) => e[0] === "event" && e[1] === "page_view").map((e) => e[2] as Record<string, string>);

beforeEach(() => { vi.useFakeTimers(); resetAnalyticsForTests(); delete window.dataLayer; delete window.gtag; document.head.innerHTML = ""; });
afterEach(() => { vi.useRealTimers(); Object.defineProperty(navigator, "onLine", { value: true, configurable: true }); });

describe("analytics", () => {
  it("is off in tests unless forced", () => {
    expect(analyticsEnabled()).toBe(false);
    initAnalytics();
    expect(document.querySelectorAll("script").length).toBe(0);
    trackScreen("learn");
    expect(window.dataLayer).toBeUndefined();
  });

  it("loads gtag.js once with IP anonymised and no automatic page view", () => {
    initAnalytics(true); initAnalytics(true);
    vi.runAllTimers();
    const scripts = document.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]');
    expect(scripts.length).toBe(1);
    expect((scripts[0] as HTMLScriptElement).src).toContain(GA_MEASUREMENT_ID);
    const config = events().find((e) => e[0] === "config")!;
    expect(config[1]).toBe(GA_MEASUREMENT_ID);
    expect(config[2]).toMatchObject({ send_page_view: false, anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
  });

  it("sends one page view per screen change, with a clean address", () => {
    window.history.replaceState(null, "", "/?invite=SECRET&u=abc#x");
    initAnalytics(true);
    trackScreen("learn"); trackScreen("learn"); trackScreen("teacher"); trackScreen("superPlan");
    const pv = pageViews();
    expect(pv.map((p) => p.page_path)).toEqual(["/", "/teacher", "/superPlan"]);
    for (const p of pv) {
      expect(p.page_location.startsWith("https://barfiaf.vercel.app/")).toBe(true);
      expect(p.page_location).not.toMatch(/[?#]|SECRET|abc/);
    }
    window.history.replaceState(null, "", "/");
  });

  it("never sends free text or emails as a screen", () => {
    expect(safeScreen("someone@example.com")).toBe("other");
    expect(safeScreen("how do I say hello")).toBe("other");
    expect(screenLocation("a@b.c")).toBe("https://barfiaf.vercel.app/other");
    initAnalytics(true);
    trackScreen("my tutor question?");
    expect(JSON.stringify(window.dataLayer)).not.toContain("tutor question");
  });

  it("loads gtag.js only after the page has loaded and gone idle, keeping calls made before then", () => {
    initAnalytics(true);
    trackScreen("learn");
    expect(document.querySelectorAll("script").length).toBe(0); // not on the first paint's critical path
    vi.advanceTimersByTime(5000);
    expect(document.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]').length).toBe(1);
    expect(pageViews().map((p) => p.page_path)).toEqual(["/"]); // queued in dataLayer, sent when the script arrives
  });

  it("waits for a connection offline and never throws", () => {
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    expect(() => initAnalytics(true)).not.toThrow();
    vi.runAllTimers();
    expect(document.querySelectorAll("script").length).toBe(0);
    window.dispatchEvent(new Event("online"));
    expect(document.querySelectorAll("script").length).toBe(1);
    const s = document.querySelector("script")!;
    expect(() => s.dispatchEvent(new Event("error"))).not.toThrow();
    expect(document.querySelectorAll("script").length).toBe(0); // removed, so the next "online" can try again
  });
});
