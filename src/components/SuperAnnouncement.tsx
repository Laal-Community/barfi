// The Super invite as a floating "important announcement": the same message as the Super invite banner (3 friends with
// your Super link = one free month of Super Barfi for you, the inviter; normal invite links don't count; progress; copy
// and share the Super link), in a sheet over the home screen with a backdrop.
// Never for a learner who has Barfi Super right now (owner, Dec 31 2026); Barfi Plus and free learners see it.
// When: on the 1st app opening counted for this account on this device (new learners after onboarding, and learners
// who already had the app the first time they open this version), then on every 3rd opening after it (1, 4, 7, …).
// × and "Later" close it for this opening only. Never once the free Super month was given, never while the server
// has no migration 0024, never during onboarding or a lesson (App mounts it only next to the home screen), and only
// on the Learn tab with no other dialog open. Guests see it too; their button opens sign-in first.
import { useEffect, useRef, useState } from "react";
import { Art } from "./ui";
import { AccountSheet } from "./Account";
import { useCloud, cloudEnabled } from "../lib/supabase";
import { useGuest } from "../lib/guest";
import { useBack } from "../lib/back";
import { haptic } from "../lib/haptics";
import { useInviteStatusLive, Slots, SuperCodeLink } from "./SuperInvite";
import { lastKnownBackend, type InviteStatus } from "../lib/inviteStatus";
import { superProgress } from "../share/certRules";
import { usePIT, type SuperInviteText } from "../i18n/superInvite";
import { useIsSuper } from "../lib/superPlan";
import "../superInvite.css";

export const OPENS_KEY = "barfi-app-opens";
/** Shown on every EVERY-th opening, starting with the first. */
export const EVERY = 3;
const SHOW_DELAY_MS = 1200;

/** Is the announcement due on this opening (1-based count of openings for this account on this device)? */
export const dueOnOpen = (opens: number) => opens >= 1 && (opens - 1) % EVERY === 0;

// Openings already counted in this run of the app (one count per account per launch, however often it re-renders).
const counted = new Map<string, number>();
/** Count this opening for `who` (an account id, or "guest") once per launch; answers the count. */
export function countOpen(who: string, store: Pick<Storage, "getItem" | "setItem"> | null = safeStorage()): number {
  const had = counted.get(who);
  if (had !== undefined) return had;
  let n = 1;
  try { n = (Number(store?.getItem(`${OPENS_KEY}:${who}`)) || 0) + 1; store?.setItem(`${OPENS_KEY}:${who}`, String(n)); } catch { /* private mode: every launch is the first */ }
  counted.set(who, n);
  return n;
}
/** Tests only: forget the openings counted in this run. */
export const resetOpenCount = () => counted.clear();
function safeStorage(): Storage | null { try { return localStorage; } catch { return null; } }

/**
 * Whether to show it now. Signed in: the server has 0024 and the free month was not given yet. Guest: this device
 * last saw a server with 0024 (a guest has no account to ask).
 */
export function announcementAllowed(x: { signedIn: boolean; backend: string; status: InviteStatus | null; guestBackend: string }): boolean {
  if (x.signedIn) return x.backend === "ready" && !!x.status && !x.status.superClaimed;
  return x.guestBackend === "ready";
}

const openDialogs = () => document.querySelectorAll('[aria-modal="true"]:not(.super-announce)').length > 0;

/** App mounts this next to the home screen (never in onboarding or a lesson); `home` is true on the Learn tab. */
export function SuperAnnouncement({ home }: { home: boolean }) {
  const user = useCloud((c) => c.user);
  const guest = useGuest((g) => g.guest);
  const live = useInviteStatusLive();
  const isSuper = useIsSuper();
  const who = user?.id ?? (guest ? "guest" : null);
  const [due, setDue] = useState<Record<string, boolean>>({});
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);
  const [signIn, setSignIn] = useState(false);

  // Count this opening for whoever is using the app (a guest who signs in is counted again as that account).
  useEffect(() => { if (who && !(who in due)) setDue((d) => ({ ...d, [who]: dueOnOpen(countOpen(who)) })); }, [who]); // eslint-disable-line react-hooks/exhaustive-deps

  const allowed = cloudEnabled && !isSuper && !!who && !!due[who] && !closed[who] && home
    && announcementAllowed({ signedIn: !!user, backend: live.backend, status: live.status, guestBackend: lastKnownBackend() });

  // A moment after the home screen settles, and only when no other dialog (install, reminders, streak) is open.
  useEffect(() => {
    if (!allowed) { setReady(false); return; }
    let id = 0;
    const tryShow = () => { if (openDialogs()) id = window.setTimeout(tryShow, 1000); else setReady(true); };
    id = window.setTimeout(tryShow, SHOW_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [allowed]);

  useEffect(() => { if (user) setSignIn(false); }, [user]);

  if (signIn && !user) return <AccountSheet onClose={() => setSignIn(false)} />;
  if (!allowed || !ready || !who) return null;
  const close = () => setClosed((c) => ({ ...c, [who]: true }));
  return <SuperAnnouncementSheet status={user ? live.status : null} t={null} onClose={close} onSignIn={() => { haptic.tap(); setSignIn(true); }} />;
}

/** The sheet itself (also used by the screenshot harness and tests). `status` null = a guest. */
export function SuperAnnouncementSheet({ status, t: given, onClose, onSignIn }: { status: InviteStatus | null; t: SuperInviteText | null; onClose(): void; onSignIn?(): void }) {
  const fromStore = usePIT();
  const t = given ?? fromStore;
  const box = useRef<HTMLDivElement>(null);
  const shut = useRef(onClose);
  shut.current = onClose;
  useBack(true, () => shut.current());

  // Focus moves into the sheet and stays there (Tab wraps); Escape closes; focus goes back where it was.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); shut.current(); return; }
      if (e.key !== "Tab" || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>("button, a[href], input, [tabindex]:not([tabindex='-1'])")].filter((x) => !x.hasAttribute("disabled"));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); before?.focus?.(); };
  }, []);

  const p = superProgress(status?.superCount ?? 0);
  return (
    <div className="super-announce" role="dialog" aria-modal="true" aria-labelledby="pa-title" aria-describedby="pa-body" onClick={onClose}>
      <div ref={box} tabIndex={-1} className="pa-sheet" onClick={(e) => e.stopPropagation()}>
        <section className="super-invite float">
          <span className="pi-shine" aria-hidden="true" />
          <span className="pi-spark s1" aria-hidden="true" /><span className="pi-spark s2" aria-hidden="true" /><span className="pi-spark s3" aria-hidden="true" />
          <button type="button" className="pi-close" onClick={onClose} aria-label={t.close}>×</button>
          <p className="pa-flag"><span className="pa-dot" aria-hidden="true" />{t.annKicker}<em>{t.annNew}</em></p>
          <div className="pi-head">
            <span className="pi-badge pa-badge" aria-hidden="true"><Art name="crown" /></span>
            <div><small className="pi-kicker">{t.kicker}</small><h2 id="pa-title">{t.title}</h2></div>
          </div>
          <p className="pi-text" id="pa-body">{t.body}</p>
          <div className="pi-progress" role="progressbar" aria-valuemin={0} aria-valuemax={p.need} aria-valuenow={p.have} aria-label={t.progress(p.have, p.need)}>
            <Slots have={p.have} need={p.need} />
            <strong>{t.progress(p.have, p.need)}</strong>
          </div>
          {status && status.superPending > 0 && <p className="pi-pending">{t.pending(status.superPending)}</p>}
          {status?.superCode && <SuperCodeLink t={t} code={status.superCode} />}
          {!status && <p className="pa-guest">{t.guestBody}</p>}
          <p className="pi-foryou"><Art name="gem" className="art-lead" />{t.forYou}</p>
          <p className="pi-note"><strong>{t.note}</strong></p>
          <div className="pa-foot">
            {!status && onSignIn && <button type="button" className="btn pa-signin" onClick={onSignIn}>{t.signInCta}</button>}
            <button type="button" className="btn pa-later" onClick={onClose}>{t.later}</button>
          </div>
        </section>
      </div>
    </div>
  );
}
