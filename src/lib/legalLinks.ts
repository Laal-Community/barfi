// Links to the public Privacy Policy and Terms of Service.
// On the website they are static pages next to the app (/privacy, /terms). The Android app's local server answers
// those paths with the app shell, so in the app the links open the public website in an in-app browser instead.
import { isNative, PUBLIC_SITE } from "./platform";
import { pagePath, type PageLang } from "./pageRoutes";

export type LegalPage = "privacy" | "terms";
export type InfoPage = "about" | "blog" | "ads";

/** Where a legal link points: next to the app on the website, the public site in the native app. */
export function legalHref(page: LegalPage, lang: string, native = isNative(), base: string = import.meta.env.BASE_URL): string {
  const l: PageLang = lang === "ps" ? "ps" : lang === "en" ? "en" : "fa";
  return `${native ? PUBLIC_SITE : base}${pagePath(page, l)}`;
}

/** The info pages (/about, /blog, /ads): Dari at the bare address, Pashto and English at /about/ps, /about/en. */
export function infoHref(page: InfoPage, lang: string, native = isNative(), base: string = import.meta.env.BASE_URL): string {
  return `${native ? PUBLIC_SITE : base}${page}${lang === "ps" || lang === "en" ? `/${lang}` : ""}`;
}

/** Click handler for a legal link: in the native app, open it in the in-app browser; on the web, let the link work. */
export function openLegalLink(e: { preventDefault(): void; currentTarget: { href: string } }, native = isNative()): void {
  if (!native) return;
  e.preventDefault();
  const url = e.currentTarget.href;
  void import("@capacitor/browser")
    .then(({ Browser }) => Browser.open({ url, toolbarColor: "#3b78c2" }))
    .catch(() => { window.open(url, "_blank"); });
}
