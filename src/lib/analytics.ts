// Google Analytics 4 (property on minanakwali@gmail.com, stream 16632723987): page views only.
//
// Privacy rules (owner, Dec 2026):
// - gtag.js is loaded once, after the app has cleaned its own address (invite codes, shared profile ids), and only
//   once the page has loaded and the browser is idle (afterLoadIdle), so it stays off the first paint's critical path.
// - Only fixed screen names are sent: never tutor text, chat, answers, names or emails. The page address sent is
//   built from the screen name alone (no query string, no hash), so nothing typed or carried in a link reaches GA.
// - IP anonymised, Google signals and ad personalisation off, no user id.
// - Offline (the Android app often is) nothing loads and nothing throws: the script is added when the device is
//   online, and every call is wrapped so a blocked or failed script can never break the app.
import { isNative, PUBLIC_SITE } from "./platform";

export const GA_MEASUREMENT_ID = "G-MR4MVK38ZW";
const SCRIPT_ID = "barfi-gtag";

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: Gtag }
}

let started = false;
let lastScreen = "";

/** Only letters, digits, dash and underscore (screen ids such as "learn", "superPlan"); anything else is dropped. */
export const safeScreen = (screen: string) => (/^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(screen) ? screen : "other");

/** The address GA sees for a screen: the public site plus the screen name, never the real URL's query or hash. */
export const screenLocation = (screen: string) => `${PUBLIC_SITE}${safeScreen(screen) === "learn" ? "" : safeScreen(screen)}`;

/** Off in tests and dev builds, and when VITE_GA_ID is "off". */
export function analyticsEnabled(): boolean {
  try {
    if (import.meta.env.MODE === "test" || !import.meta.env.PROD) return false;
    return (import.meta.env.VITE_GA_ID ?? "") !== "off";
  } catch { return false; }
}

function gtag(...args: unknown[]) {
  try { window.gtag?.(...args); } catch { /* never break the app for analytics */ }
}

function addScript() {
  try {
    if (document.getElementById(SCRIPT_ID)) return;
    const s = document.createElement("script");
    s.id = SCRIPT_ID;
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    s.onerror = () => { try { s.remove(); } catch { /* ignore */ } }; // offline or blocked: try again when back online
    document.head.appendChild(s);
  } catch { /* ignore */ }
}

/** How long gtag.js may wait for the browser to be idle once the page has loaded. */
export const GTAG_IDLE_TIMEOUT_MS = 4000;

/**
 * Runs `fn` once the page has finished loading and the browser is idle (or GTAG_IDLE_TIMEOUT_MS later at most), so
 * gtag.js (~180 KiB, mostly unused at start) never competes with the app's own first paint and scripts. Calls made
 * before then wait in window.dataLayer and are sent when the script arrives, so no page view is lost.
 */
function afterLoadIdle(fn: () => void) {
  try {
    const idle = () => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(fn, { timeout: GTAG_IDLE_TIMEOUT_MS }); else setTimeout(fn, 1500);
    };
    if (document.readyState === "complete") idle(); else window.addEventListener("load", idle, { once: true });
  } catch { fn(); }
}

/** Sets up gtag once. Safe to call many times; does nothing where analytics is off. */
export function initAnalytics(force = false): void {
  if (started || (!force && !analyticsEnabled())) return;
  try {
    started = true;
    window.dataLayer = window.dataLayer ?? [];
    if (!window.gtag) window.gtag = function () { window.dataLayer!.push(arguments); } as Gtag; // eslint-disable-line prefer-rest-params
    gtag("js", new Date());
    gtag("config", GA_MEASUREMENT_ID, {
      send_page_view: false,            // page views are sent by trackScreen with a clean address
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: screenLocation("learn"),
      app_platform: isNative() ? "android" : "web",
    });
    afterLoadIdle(() => { if (typeof navigator === "undefined" || navigator.onLine !== false) addScript(); });
    window.addEventListener("online", addScript);
  } catch { /* ignore */ }
}

/** One page view per screen change (the app switches screens without changing its address). */
export function trackScreen(screen: string): void {
  if (!started) return;
  const name = safeScreen(screen);
  if (name === lastScreen) return;
  lastScreen = name;
  gtag("event", "page_view", {
    page_title: `Barfi · ${name}`,
    page_location: screenLocation(name),
    page_path: name === "learn" ? "/" : `/${name}`,
    app_platform: isNative() ? "android" : "web",
  });
}

/** Tests only. */
export function resetAnalyticsForTests() { started = false; lastScreen = ""; }
