// The website's own pages that are not the app (/download, /privacy, /terms, /verify): the server sends each
// its own HTML (vercel.json), and the service worker lets them through (src/build/swDenylist.ts). A phone that still
// runs an older service worker, from before a page was added to that list, answers it with the app instead, so a
// visitor who is not signed in saw the sign-in screen in place of the download page. When the app finds itself on
// one of those addresses it is that stale worker: drop it and load the page again from the network (once a session,
// so it can never loop). In the Android app, which has no website pages, the page opens on the website.
export const STATIC_PAGES = ["download", "super", "privacy", "terms", "about", "blog", "ads", "verify"] as const;
export const SITE = "https://barfiaf.vercel.app";

/** The static page this address is, or null: "/download", "/download/", and "/download?x" count. */
export function staticPageOf(pathname: string, base = "/"): string | null {
  if (!pathname.startsWith(base)) return null;
  const first = pathname.slice(base.length).split("/")[0];
  return (STATIC_PAGES as readonly string[]).includes(first) ? first : null;
}

const FLAG = "barfi-static-page-retry";

/** True when the app must not start here because the page is being fetched again. */
export function leaveIfStaticPage(native: boolean, base = "/"): boolean {
  if (typeof location === "undefined") return false;
  const page = staticPageOf(location.pathname, base);
  if (!page) return false;
  if (native) { location.replace(SITE + location.pathname.slice(base.length - 1) + location.search + location.hash); return true; }
  try { if (sessionStorage.getItem(FLAG) === location.pathname) return false; sessionStorage.setItem(FLAG, location.pathname); } catch { return false; }
  const sw = navigator.serviceWorker;
  const reload = () => location.reload();
  if (!sw) { reload(); return true; }
  void sw.getRegistrations().then((rs) => Promise.all(rs.map((r) => r.unregister()))).catch(() => {}).finally(reload);
  return true;
}
