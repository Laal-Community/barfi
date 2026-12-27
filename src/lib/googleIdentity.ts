// Google sign-in on the website through Google Identity Services (One Tap / FedCM) instead of Supabase's redirect.
//
// Why: with the redirect flow Google's page says "continue to nrtferunhimpklnshqtk.supabase.co", because the OAuth
// redirect goes through Supabase's domain. With Google Identity Services the request comes from this page's own origin
// (barfiaf.vercel.app), so Google names Barfi / barfiaf.vercel.app. The ID token Google returns is traded for a
// Supabase session with signInWithIdToken (with a nonce), so accounts and sessions are exactly the same as before.
//
// Safety: off unless VITE_GOOGLE_ONE_TAP is "on" and this origin is listed in the Google client's Authorized JavaScript
// origins (GIS_ORIGINS mirrors that list). Whenever GIS cannot show its prompt (blocked, dismissed recently, script did
// not load) the caller falls back to the old redirect sign-in, so a learner is never left without a way in.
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

interface GisNotification { isSkippedMoment?: () => boolean; isDismissedMoment?: () => boolean; getDismissedReason?: () => string; isNotDisplayed?: () => boolean }
interface GisId {
  initialize(o: Record<string, unknown>): void;
  prompt(cb?: (n: GisNotification) => void): void;
  cancel(): void;
}
type GoogleWindow = Window & { google?: { accounts?: { id?: GisId } } };

let script: Promise<GisId | null> | null = null;
function loadGis(): Promise<GisId | null> {
  const w = window as GoogleWindow;
  if (w.google?.accounts?.id) return Promise.resolve(w.google.accounts.id);
  script ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve((window as GoogleWindow).google?.accounts?.id ?? null);
    s.onerror = () => { script = null; resolve(null); };
    document.head.appendChild(s);
    setTimeout(() => resolve((window as GoogleWindow).google?.accounts?.id ?? null), 8000);
  });
  return script;
}

/** Warm the GIS script up (e.g. when the sign-in gate opens) so the tap opens Google's dialog at once. */
export function preloadGis() { if (gisAllowed(window.location.origin)) void loadGis(); }

export type GisResult = { credential: string; nonce: string } | { fallback: true } | { cancelled: true };

/**
 * Ask Google for an ID token for this site. Resolves with the credential, `cancelled` when the learner closed
 * Google's dialog, or `fallback` when the dialog could not be shown (use the redirect sign-in then).
 */
export async function requestGoogleIdToken(): Promise<GisResult> {
  const id = await loadGis();
  if (!id) return { fallback: true };
  const { raw, hashed } = await makeNonce();
  return new Promise<GisResult>((resolve) => {
    let done = false;
    const finish = (r: GisResult) => { if (!done) { done = true; resolve(r); } };
    id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      nonce: hashed,
      auto_select: false,
      cancel_on_tap_outside: true,
      itp_support: true,
      use_fedcm_for_prompt: true,
      context: "signin",
      callback: (r: { credential?: string }) => finish(r.credential ? { credential: r.credential, nonce: raw } : { fallback: true }),
    });
    id.prompt((n) => {
      if (n.isNotDisplayed?.()) return finish({ fallback: true });
      if (n.isSkippedMoment?.()) return finish({ fallback: true });
      if (n.isDismissedMoment?.() && n.getDismissedReason?.() !== "credential_returned") finish({ cancelled: true });
    });
  });
}
