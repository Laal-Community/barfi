// Google sign-in on the website through Google Identity Services (Google's own button, popup mode) instead of
// Supabase's redirect.
//
// Why: with the redirect flow Google's page says "continue to nrtferunhimpklnshqtk.supabase.co", because the OAuth
// redirect goes through Supabase's domain. With Google Identity Services the request comes from this page's own origin
// (barfiaf.vercel.app), so Google names Barfi / barfiaf.vercel.app. The ID token Google returns is traded for a
// Supabase session with signInWithIdToken (with a nonce), so accounts and sessions are exactly the same as before.
//
// Safety: off unless VITE_GOOGLE_ONE_TAP is "on" and this origin is listed in the Google client's Authorized JavaScript
// origins (GIS_ORIGINS mirrors that list). Google's button is laid invisibly over Barfi's own Google pill, so the design is
// unchanged and the tap opens Google's popup. If Google's button is not ready within GIS_READY_MS (script blocked or
// slow), or a popup came back without a credential, the pill itself is tapped and runs the old redirect sign-in, so a
// learner is never left without a way in. (The earlier One Tap prompt() flow hung: under FedCM Google sends none of
// the prompt notifications it waited on.)
// The Android app does not use this (Google blocks its sign-in inside WebViews); it keeps its Custom Tab flow.

export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "").trim();

/** Origins added to the Google OAuth client's Authorized JavaScript origins. Keep in step with Google Cloud. */
export const GIS_ORIGINS = [
  "https://barfiaf.vercel.app",
  "https://barfi-git-fix-google-signin-name-mr-robot-s-projects1.vercel.app",
  "https://barfi-git-fix-google-signin-name-minanakwali-5668.vercel.app",
  "http://localhost:5173",
  "http://localhost",
];

export function gisAllowed(origin: string, flag = import.meta.env.VITE_GOOGLE_ONE_TAP, clientId = GOOGLE_CLIENT_ID): boolean {
  return (flag ?? "").trim().toLowerCase() === "on" && !!clientId && GIS_ORIGINS.includes(origin);
}

/** A random nonce (base64url) and its SHA-256 hex: Google gets the hash, Supabase the raw value. */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
  const hashed = Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}

/** How long Google's button may take to appear before the pill keeps the redirect sign-in. */
export const GIS_READY_MS = 5000;

interface GisButtonOptions { type?: string; theme?: string; size?: string; shape?: string; text?: string; width?: number; logo_alignment?: string }
interface GisId {
  initialize(o: Record<string, unknown>): void;
  renderButton(el: HTMLElement, o: GisButtonOptions): void;
  cancel?(): void;
}
type GoogleWindow = Window & { google?: { accounts?: { id?: GisId } } };

let script: Promise<GisId | null> | null = null;
function loadGis(timeoutMs = GIS_READY_MS): Promise<GisId | null> {
  const w = window as GoogleWindow;
  if (w.google?.accounts?.id) return Promise.resolve(w.google.accounts.id);
  script ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve((window as GoogleWindow).google?.accounts?.id ?? null);
    s.onerror = () => { script = null; resolve(null); };
    document.head.appendChild(s);
    setTimeout(() => resolve((window as GoogleWindow).google?.accounts?.id ?? null), timeoutMs);
  });
  return script;
}

/** Warm the GIS script up (e.g. when the sign-in gate opens) so Google's button is ready by the time it is tapped. */
export function preloadGis() { if (gisAllowed(window.location.origin)) void loadGis(); }

/** Resolves with `value`, or with `fallback` once `ms` have passed. */
export function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const id = setTimeout(() => resolve(fallback), ms);
    p.then((v) => { clearTimeout(id); resolve(v); }, () => { clearTimeout(id); resolve(fallback); });
  });
}

/** Waits until `el` holds Google's button (its iframe), up to `ms`. */
function waitForIframe(el: HTMLElement, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const has = () => !!el.querySelector("iframe");
    if (has()) return resolve(true);
    const obs = new MutationObserver(() => { if (has()) { obs.disconnect(); clearTimeout(id); resolve(true); } });
    obs.observe(el, { childList: true, subtree: true });
    const id = setTimeout(() => { obs.disconnect(); resolve(has()); }, ms);
  });
}

export interface GoogleCredential { credential: string; nonce: string }

/**
 * Render Google's sign-in button (popup mode) into `el`. Resolves true once it is on the page, false when it could not
 * be shown within `timeoutMs` (then `el` is emptied and the caller keeps its redirect button). Each credential Google
 * returns comes with the raw nonce whose SHA-256 Google signed into it, for signInWithIdToken.
 */
export async function mountGoogleButton(
  el: HTMLElement,
  opts: { width: number; onCredential(c: GoogleCredential): void },
  timeoutMs = GIS_READY_MS,
): Promise<boolean> {
  const started = Date.now();
  const id = await withTimeout(loadGis(timeoutMs), timeoutMs, null);
  if (!id || !el.isConnected) return false;
  try {
    const { raw, hashed } = await makeNonce();
    id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      nonce: hashed,
      ux_mode: "popup",
      auto_select: false,
      itp_support: true,
      context: "signin",
      callback: (r: { credential?: string }) => { if (r.credential) opts.onCredential({ credential: r.credential, nonce: raw }); },
    });
    el.replaceChildren();
    id.renderButton(el, {
      type: "standard", theme: "outline", size: "large", shape: "pill", text: "continue_with", logo_alignment: "center",
      width: Math.max(200, Math.min(400, Math.round(opts.width))),
    });
    const ok = await waitForIframe(el, Math.max(0, timeoutMs - (Date.now() - started)));
    if (!ok) el.replaceChildren();
    return ok;
  } catch (e) {
    console.warn("Barfi cloud: Google button could not be shown, using the redirect", (e as Error).message);
    el.replaceChildren();
    return false;
  }
}
