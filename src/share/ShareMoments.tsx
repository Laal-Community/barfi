// The share sheet for a milestone: a preview of the Stories card (or the certificate), and Share / Save / Close.
// Shown once per milestone after a lesson (see LessonComplete) and any time from the badges page (ShareGallery).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useStore, perksOf } from "../store";
import { useLang } from "../components/ui";
import { getOutline, COURSE_IDS } from "../content";
import type { CourseId, Lang } from "../content/schema";
import { useBack } from "../lib/back";
import { haptic, tier } from "../lib/haptics";
import { today } from "../lib/text";
import { pathItems, doneChecker } from "../lib/path";
import { cardText, num, trackNameEn, courseNameEn, type CardLang } from "./text";
import type { CardData, CertData } from "./render";
import { renderCard, renderCertificate, toBlob, certificatePdf, shareFile, saveFile, type ShareOutcome } from "./export";
import { markSeen, momentKey, certFor, setCertName, readShare, tracksOf, earnedCerts, reachedStreaks, trackProgress, keptCertKeys, type ShareMoment } from "./milestones";
import { certUnlocked, certInviteProgress } from "./certRules";
import { useInviteStatusLive } from "../components/SuperInvite";
import { usePIT } from "../i18n/superInvite";
import { Art } from "../components/ui";
import { useBuddies, loadMyCode } from "../lib/buddies";
import "../superInvite.css";
import { ensureCertVerified } from "./verify";
import { prettyVerifyId, verifyUrl, normVerifyId, VERIFY_SITE } from "../lib/certVerify";
import { isNative } from "../lib/platform";
import "./share.css";

const SHARE_URL = "https://barfiaf.vercel.app";

function trackNames(course: CourseId, key: string, lang: Lang) {
  const t = tracksOf(getOutline(course, lang)).find((x) => x.key === key);
  const fa = tracksOf(getOutline(course, "fa")).find((x) => x.key === key);
  const outline = getOutline(course, lang);
  return { local: t ? `${outline.name} · ${t.level}` : outline.name, en: trackNameEn(course, fa?.level ?? "") };
}

/** What the server keeps about a track for its verify page: its name in Dari, Pashto and English, and its finals. */
function trackFacts(course: CourseId, key: string) {
  const fa = trackNames(course, key, "fa"), ps = trackNames(course, key, "ps");
  const finals = tracksOf(getOutline(course, "fa")).find((x) => x.key === key)?.finals ?? [];
  return { names: { fa: fa.local, ps: ps.local, en: fa.en }, finals };
}

function cardFor(m: Exclude<ShareMoment, { kind: "track" }>, lang: CardLang, appLang: Lang, name: string): CardData {
  if (m.kind === "streak") return { kind: "streak", lang, name, days: m.days };
  const o = getOutline(m.course, appLang);
  // Unit titles exist in Dari and Pashto; an English card keeps the title the learner studied.
  return { kind: "unit", lang, name, unitTitle: o.units[m.unit]?.title ?? "", unitNumber: m.unit + 1, course: lang === "en" ? courseNameEn(m.course) : o.name };
}

function Sheet({ moment, onClose }: { moment: ShareMoment; onClose(): void }) {
  const appLang = useLang();
  const profileName = useStore((s) => s.profile?.name ?? "");
  const [lang, setLang] = useState<CardLang>(appLang);
  const t = cardText(appLang);
  const cert = moment.kind === "track";
  const record = useMemo(() => (cert ? certFor(moment.track, today()) : null), [cert, moment]);
  const [name, setName] = useState(() => (record?.name ?? profileName).trim());
  const isSuper = useStore((s) => perksOf(s)); // Super and Barfi Plus share certificate perks
  // The certificate's public verification id (lib/certVerify.ts): remembered on the device, or registered now.
  const [verifyId, setVerifyId] = useState<string | null>(() => (record?.verify ?? readShare().certs[moment.kind === "track" ? moment.track : ""]?.verify) || null);
  const verifyFor = async (n: string) => {
    if (moment.kind !== "track" || !record) return null;
    return ensureCertVerified({ trackKey: moment.track, record, name: n || profileName, ...trackFacts(moment.course, moment.track) }, { isSuper });
  };
  // Register when the sheet opens (and again a little later: right after the final exam the progress may still be on
  // its way to the server).
  useEffect(() => {
    if (!cert) return;
    let live = true;
    const tries = [0, 4000, 12000].map((ms) => setTimeout(() => { void verifyFor(name).then((id) => { if (live && id) setVerifyId(id); }); }, ms));
    return () => { live = false; tries.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cert, moment]);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useBack(true, onClose);
  useEffect(() => { markSeen([momentKey(moment)]); }, [moment]);
  // A certificate is one of the biggest moments: heavy success when it opens.
  useEffect(() => { if (cert) tier.heavy(); }, [cert]);

  const certData = (): CertData | null => {
    if (moment.kind !== "track" || !record) return null;
    const n = trackNames(moment.course, moment.track, appLang);
    return { lang, name: name || profileName, track: lang === "en" ? n.en : n.local, trackEn: n.en, day: record.day, id: record.id, verifyUrl: verifyId ? verifyUrl(verifyId) : undefined };
  };

  // Redraw the preview when the language or the name changes (the name only on certificates, after a short pause).
  useEffect(() => {
    let live = true, url = "";
    const id = setTimeout(async () => {
      try {
        const c = moment.kind === "track" ? await renderCertificate(certData()!, 1.2) : await renderCard(cardFor(moment, lang, appLang, profileName.trim()));
        if (!live) return;
        canvasRef.current = moment.kind === "track" ? null : c;
        url = URL.createObjectURL(await toBlob(c, "image/png"));
        if (live) setPreview(url); else URL.revokeObjectURL(url);
      } catch { if (live) setNote(t.failed); }
    }, cert ? 250 : 0);
    return () => { live = false; clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, name, moment, verifyId]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const fileBase = moment.kind === "streak" ? `barfi-${moment.days}-days` : moment.kind === "unit" ? `barfi-unit-${moment.unit + 1}` : `barfi-certificate-${record?.id ?? ""}`;
  const done = (o: ShareOutcome) => {
    if (o === "failed") setNote(t.failed);
    else if (o === "saved" || o === "downloaded") { setNote(t.saved); haptic.tap(); }
  };
  async function blob(kind: "png" | "pdf"): Promise<Blob> {
    if (moment.kind === "track") {
      if (record && name) setCertName(moment.track, name);
      // The name on the verify page follows the name on the certificate (a short wait at most; offline it is skipped).
      const id = await Promise.race([verifyFor(name), new Promise<null>((r) => setTimeout(() => r(null), 4000))]).catch(() => null);
      const data = { ...certData()!, ...(id ? { verifyUrl: verifyUrl(id) } : {}) };
      if (id && id !== verifyId) setVerifyId(id);
      const c = await renderCertificate(data, 3);
      return kind === "pdf" ? certificatePdf(c, record!.id) : toBlob(c, "image/png");
    }
    return toBlob(canvasRef.current ?? (await renderCard(cardFor(moment, lang, appLang, profileName.trim()))), "image/png");
  }
  const run = (f: () => Promise<ShareOutcome>) => async () => {
    if (busy) return;
    setBusy(true); setNote("");
    try { done(await f()); } catch { setNote(t.failed); } finally { setBusy(false); }
  };
  const share = run(async () => shareFile(await blob("png"), `${fileBase}.png`, SHARE_URL));
  const savePng = run(async () => saveFile(await blob("png"), `${fileBase}.png`));
  const savePdf = run(async () => saveFile(await blob("pdf"), `${fileBase}.pdf`));
  const langs: CardLang[] = [appLang, "en"];

  return (
    <div className="modal sheet-modal milestone-share" onClick={onClose}>
      <section className="modal-card ms-card" role="dialog" aria-modal="true" aria-labelledby="ms-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cs-close" onClick={onClose} aria-label={t.close}>×</button>
        <h3 id="ms-title">{cert ? t.certReady : t.readyTitle}</h3>
        <p>{cert ? t.certReadySub : t.readySub}</p>
        <div className="ms-langs" role="radiogroup">
          {langs.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={lang === l} className={`ms-lang ${lang === l ? "on" : ""}`} onClick={() => setLang(l)}>
              {l === "en" ? t.langEn : l === "ps" ? "پښتو" : "دری"}
            </button>
          ))}
        </div>
        {cert && (
          <label className="ms-name">
            <span>{t.nameLabel}</span>
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} dir="auto" />
          </label>
        )}
        <div className={`ms-preview ${cert ? "landscape" : "story"}`} aria-busy={!preview}>
          {preview ? <img src={preview} alt="" /> : <span className="ms-making">{t.making}</span>}
        </div>
        {cert && verifyId && (
          <p className="ms-verify"><span>{t.verifyLink}</span>
            <a href={verifyUrl(verifyId)} target="_blank" rel="noopener" dir="ltr" onClick={(e) => openVerify(e, verifyId)}>{prettyVerifyId(verifyId)}</a></p>
        )}
        {note && <p className="ms-note" role="status">{note}</p>}
        <div className="ms-actions">
          <button type="button" className="btn primary big-cta" disabled={busy || !preview} onClick={() => void share()}>{t.share}</button>
          {cert ? (
            <>
              <button type="button" className="btn" disabled={busy || !preview} onClick={() => void savePdf()}>{t.pdf}</button>
              <button type="button" className="btn" disabled={busy || !preview} onClick={() => void savePng()}>{t.png}</button>
            </>
          ) : <button type="button" className="btn" disabled={busy || !preview} onClick={() => void savePng()}>{t.save}</button>}
          <button type="button" className="btn ghost" onClick={onClose}>{t.close}</button>
        </div>
      </section>
    </div>
  );
}

const InvitePopup = lazy(() => import("../components/StudyBuddies").then((m) => ({ default: m.InvitePopup })));

/** Is this certificate open (share/certRules.ts)? Invites from the server (or this device's last answer); certificates
 * kept from before the invite rule, on the server or on this device, stay open. */
export function useCertLock() {
  const { signedIn, status, backend } = useInviteStatusLive();
  const kept = useMemo(() => [...keptCertKeys(), ...(status?.kept ?? [])], [status]);
  const invites = status?.invites ?? 0;
  return { signedIn, known: !!status, backend, invites, isOpen: (key: string) => certUnlocked(key, { invites, kept }) };
}

/** Invite progress and the Invite button (the normal invite sheet, which also shows the Super link). */
function CertGate({ compact = false }: { compact?: boolean }) {
  const p = usePIT();
  const { signedIn, known, backend, invites } = useCertLock();
  const code = useBuddies((s) => s.code);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (signedIn && !code) void loadMyCode(); }, [signedIn, code]);
  const c = certInviteProgress(invites);
  return (
    <>
      {!compact && <p>{p.lockedBody}</p>}
      {signedIn ? (
        <>
          <p className="cl-progress"><span className="pi-slots" aria-hidden="true">{Array.from({ length: c.need }, (_, i) => <i key={i} className={i < c.have ? "on" : ""} />)}</span>{p.lockedProgress(c.have, c.need)}</p>
          {/* "When you're online…" only when the count is really unknown, not when the server can't count yet (no 0024). */}
          {!known && backend !== "missing" && <p>{p.offline}</p>}
          {code && <button type="button" className="btn primary" onClick={() => { haptic.tap(); setOpen(true); }}>{p.invite}</button>}
        </>
      ) : <p>{p.guest}</p>}
      {open && code && <Suspense fallback={null}><InvitePopup code={code} again onClose={() => setOpen(false)} /></Suspense>}
    </>
  );
}

/** An earned certificate that is still locked: what it is, how to unlock it, invite. */
function LockedSheet({ moment, onClose }: { moment: Extract<ShareMoment, { kind: "track" }>; onClose(): void }) {
  const appLang = useLang();
  const p = usePIT(), t = cardText(appLang);
  useBack(true, onClose);
  useEffect(() => { markSeen([momentKey(moment)]); }, [moment]);
  useEffect(() => { tier.medium(); }, []);
  return (
    <div className="modal sheet-modal milestone-share" onClick={onClose}>
      <section className="modal-card ms-card cert-locked" role="dialog" aria-modal="true" aria-labelledby="cl-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cs-close" onClick={onClose} aria-label={t.close}>×</button>
        <span className="cl-seal" aria-hidden="true"><Art name="gradcap" /><span className="cl-lock"><Art name="lock" /></span></span>
        <h3 id="cl-title">{p.lockedTitle}</h3>
        <p className="cl-track">{trackNames(moment.course, moment.track, appLang).local}</p>
        <CertGate />
        <button type="button" className="btn ghost" onClick={onClose}>{t.close}</button>
      </section>
    </div>
  );
}

/** A certificate opens as the share sheet when it is unlocked, otherwise as the locked sheet. */
function MomentSheet({ moment, onClose }: { moment: ShareMoment; onClose(): void }) {
  const { isOpen } = useCertLock();
  if (moment.kind === "track" && !isOpen(moment.track)) return <LockedSheet moment={moment} onClose={onClose} />;
  return <Sheet moment={moment} onClose={onClose} />;
}

/** Offer each moment in turn (certificates first), then call onDone. */
export default function ShareMoments({ moments, onDone }: { moments: ShareMoment[]; onDone(): void }) {
  const [i, setI] = useState(0);
  useEffect(() => { if (!moments.length) onDone(); }, [moments, onDone]);
  if (i >= moments.length) return null;
  const next = () => { if (i + 1 < moments.length) setI(i + 1); else onDone(); };
  return <MomentSheet key={i} moment={moments[i]} onClose={next} />;
}

/** Badges page: certificates for finished tracks, and cards for streak milestones and finished units. */
export function ShareGallery() {
  const appLang = useLang();
  const completed = useStore((s) => s.completed);
  const best = useStore((s) => Math.max(s.bestStreak ?? 0, s.streak?.count ?? 0));
  const course = useStore((s) => s.course);
  const t = cardText(appLang);
  const [open, setOpen] = useState<ShareMoment | null>(null);
  const certs = useMemo(() => COURSE_IDS.flatMap((c) => earnedCerts(getOutline(c, appLang), completed).map((tr) => ({ course: c, key: tr.key }))), [completed, appLang]);
  const lock = useCertLock();
  const p = usePIT();
  const anyLocked = certs.some((c) => !lock.isOpen(c.key));
  const units = useMemo(() => {
    const o = getOutline(course, appLang), done = doneChecker(pathItems(o), completed);
    return o.units.map((u, i) => ({ u, i })).filter(({ u }) => done(`exam-${u.id}`)).slice(-6).reverse();
  }, [course, completed, appLang]);
  const streaks = reachedStreaks(best).slice().reverse();
  const stored = readShare().certs;
  return (
    <>
      <h2 className="section-title certs-title" id="certificates">{t.certsTitle}</h2>
      {certs.length > 0 && anyLocked && <div className="card cert-gate-card"><strong>{p.lockedTitle}</strong><CertGate /></div>}
      {certs.length ? (
        <div className="ms-gallery">
          {certs.map((c) => {
            const n = trackNames(c.course, c.key, appLang);
            const locked = !lock.isOpen(c.key);
            return (
              <button key={c.key} type="button" className={`ms-item cert ${locked ? "locked" : ""}`} onClick={() => setOpen({ kind: "track", course: c.course, track: c.key })}>
                {locked && <span className="ms-lock"><Art name="lock" />{p.locked}</span>}
                <span className="ms-seal" aria-hidden="true" /><strong>{n.local}</strong><small dir="ltr">{locked ? n.en : stored[c.key]?.id ?? n.en}</small>
              </button>
            );
          })}
        </div>
      ) : <CertPreview />}
      {(streaks.length > 0 || units.length > 0) && (
        <>
          <h2 className="section-title">{t.cardsTitle}</h2>
          <div className="ms-gallery">
            {streaks.map((d) => (
              <button key={`s${d}`} type="button" className="ms-item streak" onClick={() => setOpen({ kind: "streak", days: d })}>
                <strong>{num(appLang, d)}</strong><small>{t.streakChip(num(appLang, d)).replace(num(appLang, d), "").trim()}</small>
              </button>
            ))}
            {units.map(({ u, i }) => (
              <button key={u.id} type="button" className="ms-item unit" onClick={() => setOpen({ kind: "unit", course, unit: i, unitId: u.id })}>
                <strong>{num(appLang, i + 1)}</strong><small>{u.title}</small>
              </button>
            ))}
          </div>
        </>
      )}
      <VerifyEntry />
      {open && <ShareMoments moments={[open]} onDone={() => setOpen(null)} />}
    </>
  );
}

/** Open a certificate's public page: next to the app on the website, the public site in an in-app browser in the app. */
function openVerify(e: { preventDefault(): void } | null, id: string) {
  const url = verifyUrl(id, isNative() || typeof location === "undefined" ? VERIFY_SITE : location.origin);
  e?.preventDefault();
  if (isNative()) {
    void import("@capacitor/browser").then(({ Browser }) => Browser.open({ url, toolbarColor: "#3b78c2" })).catch(() => { window.open(url, "_blank"); });
  } else window.open(url, "_blank", "noopener");
}

/** "Verify a certificate": type the id printed on any Barfi certificate and open its public page. */
function VerifyEntry() {
  const t = cardText(useLang());
  const [v, setV] = useState("");
  const [bad, setBad] = useState(false);
  return (
    <form className="card verify-entry" onSubmit={(e) => { e.preventDefault(); const id = normVerifyId(v); setBad(!id); if (id) openVerify(null, id); }}>
      <h2 className="sub-title">{t.verifyTitle}</h2>
      <p className="muted">{t.verifySub}</p>
      <div className="ve-row">
        <input className="answer-input" value={v} dir="ltr" maxLength={80} autoComplete="off" autoCapitalize="characters" spellCheck={false}
          placeholder="XXXX-XXXX-XXXX-XXXX" aria-label={t.verifyTitle} aria-invalid={bad} onChange={(e) => { setV(e.target.value); setBad(false); }} />
        <button className="btn primary" type="submit">{t.verifyGo}</button>
      </div>
      {bad && <p className="backup-note bad" role="alert">{t.verifyBad}</p>}
    </form>
  );
}

/** No certificate yet: a sample of the certificate (with the learner's name and their next level) and how to earn it,
 * with their progress toward the next one. */
function CertPreview() {
  const appLang = useLang();
  const completed = useStore((s) => s.completed);
  const course = useStore((s) => s.course);
  const profileName = useStore((s) => s.profile?.name ?? "");
  const t = cardText(appLang);
  const progress = useMemo(() => trackProgress(getOutline(course, appLang), completed), [course, completed, appLang]);
  const next = progress.find((p) => !p.complete) ?? progress[0];
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    let live = true, url = "";
    const n = next ? trackNames(course, next.track.key, appLang) : { local: getOutline(course, appLang).name, en: courseNameEn(course) };
    void renderCertificate({ lang: appLang, name: profileName.trim() || t.nameLabel, track: n.local, trackEn: n.en, day: today(), id: "BARFI-SAMPLE" }, 0.8)
      .then((c) => toBlob(c, "image/png"))
      .then((b) => { url = URL.createObjectURL(b); if (live) setImg(url); else URL.revokeObjectURL(url); })
      .catch(() => {});
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [course, appLang, profileName, next?.track.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = next && next.total ? Math.round((next.done / next.total) * 100) : 0;
  return (
    <div className="cert-preview">
      <p className="cert-preview-title">{t.previewTitle}</p>
      <div className="cert-sample" aria-label={t.sampleBadge}>
        {img ? <img src={img} alt={t.previewTitle} /> : <div className="cert-sample-blank" />}
        <span className="cert-sample-badge">{t.sampleBadge}</span>
      </div>
      {next && (
        <div className="card cert-next">
          <div className="cert-next-head">
            <span className="ms-seal" aria-hidden="true" />
            <div><small>{t.nextCert}</small><strong>{trackNames(course, next.track.key, appLang).local}</strong></div>
          </div>
          <div className="cert-bar" role="progressbar" aria-valuemin={0} aria-valuemax={next.total} aria-valuenow={next.done}><i style={{ width: `${pct}%` }} /></div>
          <small className="cert-next-sub">{next.done >= next.total ? t.finalLeft : t.unitsDone(num(appLang, next.done), num(appLang, next.total))}</small>
        </div>
      )}
      <h3 className="sub-title">{t.howTitle}</h3>
      <ol className="cert-steps">{t.howSteps.map((step, i) => <li key={i}><b>{num(appLang, i + 1)}</b><span>{step}</span></li>)}</ol>
    </div>
  );
}
