// The analytics cookie choice (launch checklist, Dec 2026). Barfi's own storage (progress, sign-in, the offline
// cache) is essential and needs no choice. Google Analytics (lib/analytics) is the only non-essential tool: it sets
// its own _ga cookies, so it loads only after the learner allows it, and a "no" (or no answer yet) means it never
// loads. The choice is kept on this device under "barfi-consent" and can be changed any time in Profile.
import { create } from "zustand";
import { analyticsEnabled, disableAnalytics, initAnalytics } from "./analytics";

export const CONSENT_KEY = "barfi-consent";
export interface Consent { analytics: boolean; at: number; v: 1 }

export function readConsent(storage: Pick<Storage, "getItem"> | null = safeStorage()): Consent | null {
  try {
    const raw = storage?.getItem(CONSENT_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Partial<Consent>;
    return typeof c.analytics === "boolean" ? { analytics: c.analytics, at: Number(c.at) || 0, v: 1 } : null;
  } catch { return null; }
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

export const useConsent = create<{ consent: Consent | null }>(() => ({ consent: readConsent() }));

/** Save the learner's choice and act on it at once: allow → GA starts; refuse → GA stops and its cookies go. */
export function setAnalyticsConsent(analytics: boolean, now = Date.now()): void {
  const consent: Consent = { analytics, at: now, v: 1 };
  try { safeStorage()?.setItem(CONSENT_KEY, JSON.stringify(consent)); } catch { /* the choice still holds for this visit */ }
  useConsent.setState({ consent });
  if (analytics) initAnalytics(); else disableAnalytics();
}

/** Start analytics only when it is on for this build AND the learner allowed it. */
export function startAnalyticsIfAllowed(): void {
  if (readConsent()?.analytics === true) initAnalytics();
}

/** The banner asks only when there is something to ask about (analytics on in this build) and no answer yet. */
export const needsConsentQuestion = (consent: Consent | null, enabled = analyticsEnabled()) => enabled && consent === null;
