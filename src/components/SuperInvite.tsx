// The Super invite banner: "invite 3 friends with your Super link and get Super Barfi free for one month" (for the inviter
// only; friends get the normal 200 gems), with progress, the Super link, copy and share, and the note that normal invite
// links don't count. On the home screen (variant "home", can be put away for a week) and in the invite section and
// invite sheet (variant "section"). After the 3rd friend it shows the "Super unlocked" state instead.
// Never shown to a learner who has Barfi Super right now (owner, Dec 31 2026): no banner, no unlocked card, no note
// about the Super link. Barfi Plus and free learners still see it.
// Rules: share/certRules.ts. Server: public.invite_status (supabase/migrations/0024_certificates_and_pro_invites.sql).
import { useEffect, useState } from "react";
import { Art } from "./ui";
import { useCloud, cloudEnabled } from "../lib/supabase";
import { haptic } from "../lib/haptics";
import { copyText, shareLink } from "../lib/shareLink";
import { useInviteStatus, loadInviteStatus, superInviteLink, type InviteStatus } from "../lib/inviteStatus";
import { superProgress, certInviteProgress } from "../share/certRules";
import { usePIT, longDay, type SuperInviteText } from "../i18n/superInvite";
import { useIsSuper } from "../lib/superPlan";
import "../superInvite.css";

const SNOOZE = "barfi-super-invite-banner-snooze";
const UNLOCKED_SEEN = "barfi-super-invite-banner-unlocked-seen";
const WEEK = 7 * 24 * 3600 * 1000;
const readNum = (k: string) => { try { return Number(localStorage.getItem(k) ?? 0) || 0; } catch { return 0; } };
const writeNum = (k: string, v: number) => { try { localStorage.setItem(k, String(v)); } catch { /* ignore */ } };

/** The invite status once signed in (asked once per mount; the device's last answer meanwhile). */
export function useInviteStatusLive(): { signedIn: boolean; backend: string; status: InviteStatus | null } {
  const user = useCloud((s) => s.user);
  const { backend, status, userId } = useInviteStatus();
  useEffect(() => { if (user && cloudEnabled) void loadInviteStatus(); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return { signedIn: !!user, backend, status: user && userId === user.id ? status : null };
}

/** Three friend slots that fill in turn. */
export function Slots({ have, need }: { have: number; need: number }) {
  return (
    <span className="pi-slots" aria-hidden="true">
      {Array.from({ length: need }, (_, i) => <i key={i} className={i < have ? "on" : ""} style={{ animationDelay: `${0.15 * i}s` }} />)}
    </span>
  );
}

export function SuperCodeLink({ t, code }: { t: SuperInviteText; code: string }) {
  const [copied, setCopied] = useState(false);
  const url = superInviteLink(code);
  const flash = () => { setCopied(true); haptic.tap(); setTimeout(() => setCopied(false), 1800); };
  return (
    <div className="pi-link">
      <span className="pi-link-text"><small>{t.linkLabel}</small><strong dir="ltr">{url.replace(/^https:\/\//, "")}</strong></span>
      <span className="pi-actions">
        <button type="button" className="btn small pi-copy" onClick={() => void copyText(url).then(flash)}>{copied ? t.copied : t.copy}</button>
        <button type="button" className="btn small pi-share" onClick={() => void shareLink(t.shareText(code), url, t.share).then((r) => { if (r === "copied") flash(); })}>{t.share}</button>
      </span>
    </div>
  );
}

/** The banner itself, from a status (also used by the screenshot harness and tests). */
export function SuperInviteCard({ status, variant, t, onClose }: { status: InviteStatus; variant: "home" | "section"; t: SuperInviteText; onClose?(): void }) {
  if (status.superClaimed) {
    return (
      <section className={`super-invite unlocked ${variant}`} aria-labelledby={`pi-u-${variant}`}>
        <span className="pi-glow" aria-hidden="true" />
        {onClose && <button type="button" className="pi-close" onClick={onClose} aria-label={t.close}>×</button>}
        <span className="pi-badge" aria-hidden="true"><Art name="crown" /></span>
        <div className="pi-body">
          <small className="pi-kicker">{t.kicker}</small>
          <h3 id={`pi-u-${variant}`}>{t.unlockedTitle}</h3>
          <p>{t.unlockedBody(status.superFreeUntil ? longDay(status.superFreeUntil, t.lang) : "")}</p>
        </div>
      </section>
    );
  }
  const p = superProgress(status.superCount);
  return (
    <section className={`super-invite ${variant}`} aria-labelledby={`pi-t-${variant}`}>
      <span className="pi-shine" aria-hidden="true" />
      <span className="pi-spark s1" aria-hidden="true" /><span className="pi-spark s2" aria-hidden="true" /><span className="pi-spark s3" aria-hidden="true" />
      {onClose && <button type="button" className="pi-close" onClick={onClose} aria-label={t.close}>×</button>}
      <div className="pi-head">
        <span className="pi-badge" aria-hidden="true"><Art name="crown" /></span>
        <div><small className="pi-kicker">{t.kicker}</small><h3 id={`pi-t-${variant}`}>{t.title}</h3></div>
      </div>
      {variant === "section" && <p className="pi-text">{t.body}</p>}
      <div className="pi-progress" role="progressbar" aria-valuemin={0} aria-valuemax={p.need} aria-valuenow={p.have} aria-label={t.progress(p.have, p.need)}>
        <Slots have={p.have} need={p.need} />
        <strong>{t.progress(p.have, p.need)}</strong>
      </div>
      {status.superPending > 0 && <p className="pi-pending">{t.pending(status.superPending)}</p>}
      {status.superCode && <SuperCodeLink t={t} code={status.superCode} />}
      <p className="pi-foryou"><Art name="gem" className="art-lead" />{t.forYou}</p>
      <p className="pi-note"><strong>{t.note}</strong></p>
      {variant === "section" && <p className="pi-certs">{t.certCount}</p>}
    </section>
  );
}

/** Home screen: signed in, backend ready. Put away for a week with ×; the unlocked state is shown until closed. */
export function SuperInviteBanner({ variant = "home" }: { variant?: "home" | "section" }) {
  const t = usePIT();
  const { signedIn, backend, status } = useInviteStatusLive();
  const [, setTick] = useState(0);
  const isSuper = useIsSuper();
  if (isSuper || !signedIn || backend === "missing" || !status) return null;
  if (variant === "home") {
    if (status.superClaimed) {
      if (readNum(UNLOCKED_SEEN)) return null;
      return <SuperInviteCard status={status} variant="home" t={t} onClose={() => { writeNum(UNLOCKED_SEEN, Date.now()); setTick((n) => n + 1); }} />;
    }
    if (Date.now() - readNum(SNOOZE) < WEEK) return null;
    return <SuperInviteCard status={status} variant="home" t={t} onClose={() => { writeNum(SNOOZE, Date.now()); setTick((n) => n + 1); }} />;
  }
  return <SuperInviteCard status={status} variant="section" t={t} />;
}

/** Under the normal invite card: what the normal link counts for, and the certificate unlock progress. */
export function NormalInviteNote() {
  const t = usePIT();
  const { status } = useInviteStatusLive();
  const isSuper = useIsSuper();
  const c = certInviteProgress(status?.invites ?? 0);
  return (
    <div className="pi-normal-note">
      {!isSuper && <p data-testid="normal-invite-note">{t.normalNote}</p>}
      {status && <p className="pi-gate"><Art name="lock" className="art-lead" />{t.certGate(c.have, c.need)}</p>}
    </div>
  );
}
