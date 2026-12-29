import { useEffect, useRef, useState, type FormEvent } from "react";
import { useT, useLang, Art, Icon } from "./ui";
import { characters } from "../content";
import type { SplashScene } from "../splash/splashScene";
import { cloudEnabled, useCloud } from "../lib/supabase";
import type { AuthProblem } from "../lib/sync";
import { LegalLinks } from "./LegalLinks";
import { GoogleButton } from "./GoogleButton";
import type { GoogleCredential } from "../lib/googleIdentity";
import { useBack } from "../lib/back";
import { startGuest, useGuest } from "../lib/guest";
import { useStore } from "../store";
import { useGuestT } from "../i18n/guest";
import { DeleteAccountButton } from "../compliance/DeleteAccount";
import { useEscape } from "../lib/escape";
import { useComplianceT } from "../i18n/compliance";
import { legalHref, openLegalLink } from "../lib/legalLinks";

// Signing in is required whenever Supabase is configured (App shows AccountSheet as a full-screen gate), except
// offline: then the app opens as a guest (lib/guest) and the sheet is offered once back online (GuestPrompt).
const sync = () => import("../lib/sync");

export function AccountSection() {
  const t = useT();
  const { user, status } = useCloud();
  const guest = useGuest((g) => g.guest);
  const g = useGuestT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!cloudEnabled) return null;
  return (
    <>
      <h2 className="section-title">{t.account}</h2>
      <div className="card account-card">
        {user ? (
          <>
            <p className="account-who"><Art name="cloud" className="art-lead" />{t.signedInAs(user.email)}</p>
            {t.syncStatus[status] && <p className={`account-status ${status}`} role="status">{t.syncStatus[status]}</p>}
            <button className="btn ghost small" disabled={busy} onClick={async () => { setBusy(true); try { await (await sync()).signOut(); } finally { setBusy(false); } }}>{t.signOut}</button>
            <DeleteAccountButton />
            <LegalLinks />
          </>
        ) : (
          <>
            <p>{guest ? g.guestNote : t.accountHint}</p>
            <button className="btn primary small" onClick={() => setOpen(true)}><Art name="cloud" className="art-lead" />{t.signInOrUp}</button>
          </>
        )}
      </div>
      {open && !user && <AccountSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** Shown anywhere after opening a password-reset link. */
export function PasswordRecovery() {
  const recovery = useCloud((s) => s.recovery);
  if (!cloudEnabled || !recovery) return null;
  return <AccountSheet initial="newPassword" onClose={() => useCloud.setState({ recovery: false })} />;
}

type Mode = "signIn" | "signUp" | "reset" | "newPassword";

export function AccountSheet({ initial = "signIn", onClose, required = false, intro }: {
  initial?: Mode; onClose(): void; required?: boolean;
  /** A title, text and close button of its own (the sheet offered to a guest back online). */
  intro?: { title: string; body: string; later: string };
}) {
  const t = useT(), lang = useLang(), c = useComplianceT();
  const [mode, setMode] = useState<Mode>(initial);
  const [agree, setAgree] = useState(false);
  // The sign-in gate opens on a welcome screen (Google / email pills over the mountains); the email form is one tap in.
  const [welcome, setWelcome] = useState(required && initial === "signIn" && !intro);
  useBack(!required, onClose);
  useEscape(!required, onClose);
  useBack(required && (mode === "signUp" || mode === "reset"), () => setMode("signIn"));
  useBack(required && !welcome && mode === "signIn", () => { setWelcome(true); setMsg(null); });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const go = (m: Mode) => { setMode(m); setMsg(null); };
  const bad = (p: AuthProblem) => {
    setMsg({ ok: false, text: t.authErrors[p] });
    // The sign-in gate cannot reach the server: open the app as an offline guest instead of leaving the learner stuck.
    if (required && p === "network") useGuest.setState({ unreachable: true });
  };

  // Warm Google's sign-in script up so the Google button opens its dialog at once (website only, when enabled).
  useEffect(() => { void import("../lib/googleIdentity").then((m) => m.preloadGis()).catch(() => {}); }, []);

  async function google() {
    setBusy(true); setMsg(null);
    try { const r = await (await sync()).signInWithGoogle(); if (!r.ok) bad(r.problem); } catch { bad("other"); } finally { setBusy(false); }
  }

  // Google's popup (website) returned an ID token: trade it for the Barfi session.
  async function googleToken(c: GoogleCredential) {
    setBusy(true); setMsg(null);
    try { const r = await (await sync()).signInWithGoogleIdToken(c.credential, c.nonce); if (r.ok) onClose(); else bad(r.problem); }
    catch { bad("other"); } finally { setBusy(false); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (mode === "signUp" && !agree) return; // the box is required (and unticked by default)
    setBusy(true); setMsg(null);
    try {
      const s = await sync();
      if (mode === "signIn") { const r = await s.signIn(email.trim(), password); if (r.ok) onClose(); else bad(r.problem); }
      if (mode === "signUp") {
        const r = await s.signUp(email.trim(), password);
        if (!r.ok) bad(r.problem);
        else if (r.confirm) { setMsg({ ok: true, text: t.checkEmail }); setMode("signIn"); setPassword(""); }
        else onClose();
      }
      if (mode === "reset") { const r = await s.sendPasswordReset(email.trim()); if (r.ok) setMsg({ ok: true, text: t.resetSent }); else bad(r.problem); }
      if (mode === "newPassword") {
        const r = await s.setNewPassword(password);
        if (r.ok) { setMsg({ ok: true, text: t.passwordSaved }); setTimeout(onClose, 1200); } else bad(r.problem);
      }
    } catch { bad("other"); } finally { setBusy(false); }
  }

  const title = mode === "signUp" ? t.signUp : mode === "reset" ? t.forgotPassword : mode === "newPassword" ? t.newPassword : t.signIn;
  const action = mode === "signUp" ? t.signUp : mode === "reset" ? t.sendReset : mode === "newPassword" ? t.setPassword : t.signIn;
  if (welcome && mode === "signIn") return (
    <WelcomeGate busy={busy} msg={msg} onGoogle={google} onGoogleToken={googleToken} onEmail={() => { setWelcome(false); setMsg(null); }} />
  );
  return (
    <div className={required ? "modal sign-in-gate mountain-gate" : "modal"} onClick={required ? undefined : onClose}>
      {required && <MountainBackdrop />}
      {required && <button type="button" className="icon-btn mg-back" aria-label={t.onb.back} onClick={() => {
        if (mode === "signIn") { setWelcome(true); setMsg(null); } else go("signIn");
      }}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></button>}
      <form className="modal-card account-sheet" role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        {!required && <button type="button" className="icon-btn sheet-close" aria-label={t.close} onClick={onClose}><Icon name="close" /></button>}
        <h3 id="account-title"><Art name="cloud" className="art-lead" />{intro && (mode === "signIn" || mode === "signUp") ? intro.title : title}</h3>
        {mode === "signIn" || mode === "signUp" ? <>
          <p>{intro ? intro.body : required ? t.signInRequired : t.accountHint}</p>
          {!required && <>
            <GoogleButton className="btn google-btn" busy={busy} onRedirect={google} onToken={googleToken}><GoogleMark />{t.continueGoogle}</GoogleButton>
            <p className="or-line"><span>{t.orEmail}</span></p>
          </>}
        </> : null}
        {mode !== "newPassword" && (
          <label className="field"><span>{t.email}</span>
            <input className="answer-input" type="email" dir="ltr" required autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        )}
        {mode !== "reset" && (
          <label className="field"><span>{mode === "newPassword" ? t.newPassword : t.password}{mode !== "signIn" && <small> · {t.passwordRule}</small>}</span>
            <input className="answer-input" type="password" dir="ltr" required minLength={mode === "signIn" ? 1 : 8} autoFocus={mode === "newPassword"}
              autoComplete={mode === "signIn" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {mode === "signUp" && (
          <label className="check-line signup-agree">
            <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>{c.agreeBefore} <a href={legalHref("terms", lang)} onClick={openLegalLink}>{t.termsOfService}</a> {c.agreeAnd} <a href={legalHref("privacy", lang)} onClick={openLegalLink}>{t.privacyPolicy}</a>{/^[.،]/.test(c.agreeAfter) ? "" : " "}{c.agreeAfter} {c.agreeAge}</span>
          </label>
        )}
        {mode === "signIn" && <p className="legal-notice">{c.gateNotice}</p>}
        {msg && <p className={`account-msg ${msg.ok ? "ok" : "bad"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
        <button className="btn primary" disabled={busy || (mode === "signUp" && !agree)}>{action}</button>
        {mode === "signIn" && <>
          <button type="button" className="link-btn" onClick={() => go("reset")}>{t.forgotPassword}</button>
          <button type="button" className="link-btn" onClick={() => go("signUp")}>{t.noAccount}</button>
        </>}
        {mode === "signUp" && <button type="button" className="link-btn" onClick={() => go("signIn")}>{t.haveAccount}</button>}
        {intro && <button type="button" className="btn ghost small guest-later" onClick={onClose}>{intro.later}</button>}
        {mode === "reset" && <button type="button" className="link-btn" onClick={() => go("signIn")}>{t.backToSignIn}</button>}
        {/* Google's OAuth verification needs the privacy policy linked from the home page, which is this gate. */}
        <LegalLinks />
      </form>
    </div>
  );
}

/** The full-bleed snowy mountains behind the sign-in gate. A 150-byte blurred copy is painted at once (CSS), and the
 *  real picture (public/img/signin/mountains.webp, ~110 KB, bundled in the APK) fades in over it once decoded. */
function MountainBackdrop() {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { if (ref.current?.complete && ref.current.naturalWidth) setLoaded(true); }, []);
  return (
    <div className="mg-backdrop" aria-hidden="true">
      <img ref={ref} className={loaded ? "mg-bg loaded" : "mg-bg"} src={`${import.meta.env.BASE_URL}img/signin/mountains.webp`} alt=""
        decoding="async" draggable={false} onLoad={() => setLoaded(true)} />
    </div>
  );
}

/** Barfi standing above the logo: his still portrait (the splash's own render, no motion) until the live 3D is drawn,
 *  then the 3D takes over (src/splash/gateBarfi.ts). Back to the still if the WebGL context is lost. */
function GateBarfi() {
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  useEffect(() => {
    let cancelled = false, scene: SplashScene | null = null;
    const onVis = () => scene?.setRunning(document.visibilityState !== "hidden");
    void import("../splash/gateBarfi").then((m) => m.mountGateBarfi(host.current!, () => cancelled, () => {
      setLive(false); scene?.dispose(); scene = null;
    })).then((s) => {
      if (!s) return;
      if (cancelled) { s.dispose(); return; }
      scene = s; setLive(true);
      document.addEventListener("visibilitychange", onVis);
    }).catch(() => {});
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVis); scene?.dispose(); scene = null; };
  }, []);
  return (
    <div ref={host} className={live ? "mg-stage live" : "mg-stage"} aria-hidden="true">
      <img className="mg-still" src={`${import.meta.env.BASE_URL}img/splash-barfi.webp`} alt="" draggable={false} />
    </div>
  );
}

/** The gate's first screen: logo and wordmark low on the mountains, then the existing sign-in ways as pills. */
function WelcomeGate({ busy, msg, onGoogle, onGoogleToken, onEmail }: {
  busy: boolean; msg: { ok: boolean; text: string } | null; onGoogle(): void; onGoogleToken(c: GoogleCredential): void; onEmail(): void;
}) {
  const t = useT(), lang = useLang(), g = useGuestT(), c = useComplianceT();
  // Its entrance waits for the launch splash to start fading (html.sp-gone, src/splash/splash.ts); never forever.
  useEffect(() => {
    const id = setTimeout(() => document.documentElement.classList.add("sp-gone"), 12_000);
    return () => clearTimeout(id);
  }, []);
  return (
    <main className="sign-in-gate mountain-gate mg-welcome" aria-labelledby="mg-title">
      <MountainBackdrop />
      <div className="mg-content">
        <GateBarfi />
        <h1 id="mg-title" className="mg-brand">
          <img src={`${import.meta.env.BASE_URL}img/barfi-logo.webp`} alt="" width={44} height={44} draggable={false} />
          <span>{characters.mascot.name[lang]}</span>
        </h1>
        {msg && <p className={`account-msg mg-msg ${msg.ok ? "ok" : "bad"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
        <div className="mg-actions">
          <GoogleButton className="mg-pill mg-pill-light" busy={busy} onRedirect={onGoogle} onToken={onGoogleToken}><GoogleMark />{t.continueGoogle}</GoogleButton>
          <button type="button" className="mg-pill mg-pill-dark" disabled={busy} onClick={onEmail}>{t.continueEmail}</button>
          <button type="button" className="btn ghost small mg-guest" disabled={busy} onClick={() => startGuest(useStore.getState())}>{g.continueGuest}</button>
        </div>
        <p className="legal-notice mg-notice">{c.gateNotice}</p>
        <LegalLinks className="mg-legal" />
      </div>
    </main>
  );
}

/** Google's "G" mark, drawn inline (no image request). */
const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
);
