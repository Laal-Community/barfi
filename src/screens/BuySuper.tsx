// Buy Barfi Super (سوپر برفی): what Super adds over the free plan, its price, HesabPay marked "Coming soon" (disabled,
// no payment code here), and for now buying with mobile credit: the owner's number (one constant in lib/superPlan.ts)
// with a clear warning to message on WhatsApp first. Reached from the tutor's upsell, the out-of-energy screen and
// Profile. Strings in src/i18n/superPlan.ts (fa/ps/en).
// A switch at the top picks Afghanistan (AFN, HesabPay soon, mobile credit) or Iran (toman with a special price, a 3D
// bank card for card to card, receipt and email on WhatsApp). The choice is kept in this browser; the first visit
// starts on Iran when the device's time zone is Tehran.
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Art, Icon, useLang } from "../components/ui";
import { Live3D, StillArt } from "../three/Live3D";
import { useSuperText } from "../i18n/superPlan";
import { useCloud } from "../lib/supabase";
import { useStore } from "../store";
import { fd } from "../lib/text";
import { useBack } from "../lib/back";
import {
  SUPER_CONTACT_PHONE, SUPER_CONTACT_PHONE_DISPLAY, SUPER_HESABPAY_READY, SUPER_PRICE_AFN, SUPER_WHATSAPP_URL,
  SUPER_IRAN_PHONE, SUPER_IRAN_PHONE_DISPLAY, SUPER_IRAN_WHATSAPP_URL, SUPPORT_EMAIL,
  SUPER_IRAN_CARD, SUPER_IRAN_CARD_HOLDER, SUPER_IRAN_PRICE_OLD_TOMAN, SUPER_IRAN_PRICE_TOMAN,
  isSuperState, refreshSuper, superUntilOf,
} from "../lib/superPlan";
import { SuperInviteBanner } from "../components/SuperInvite";
import "./buySuper.css";

const NO_END = 253402300799000;
type Region = "af" | "ir";
const REGION_KEY = "barfi.superRegion";
function startRegion(): Region {
  try { const r = localStorage.getItem(REGION_KEY); if (r === "af" || r === "ir") return r; } catch { /* no storage */ }
  try { if (Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Tehran") return "ir"; } catch { /* no Intl */ }
  return "af";
}
/** 399000 -> "۳۹۹٬۰۰۰" (fa/ps) or "399,000" (en). */
const money = (n: number, en: boolean) => (en ? n.toLocaleString("en-US") : fd(n.toLocaleString("en-US")).replace(/,/g, "٬"));

/** The bank card for card to card: it tilts toward the finger or pointer (not with reduced motion). */
function BankCard({ st }: { st: ReturnType<typeof useSuperText> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const groups = SUPER_IRAN_CARD.match(/\d{4}/g) ?? [SUPER_IRAN_CARD];
  const tilt = (e: RPointerEvent) => {
    const el = ref.current; if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    el.style.setProperty("--rx", `${(-y * 16).toFixed(1)}deg`); el.style.setProperty("--ry", `${(x * 20).toFixed(1)}deg`);
    el.style.setProperty("--gx", `${((x + .5) * 100).toFixed(0)}%`); el.style.setProperty("--gy", `${((y + .5) * 100).toFixed(0)}%`);
  };
  const reset = () => { const el = ref.current; if (el) { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); } };
  const copy = async () => { try { await navigator.clipboard.writeText(SUPER_IRAN_CARD); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* no clipboard */ } };
  return (
    <div className="bs-card-wrap">
      <div ref={ref} className="bs-bank" onPointerMove={tilt} onPointerLeave={reset} data-testid="super-iran-card">
        <span className="bs-bank-glare" aria-hidden="true" />
        <div className="bs-bank-top"><span className="bs-bank-name">{st.cardBank}</span><span className="bs-bank-logo" aria-hidden="true">✦</span></div>
        <span className="bs-chip" aria-hidden="true"><i /><i /><i /></span>
        <p className="bs-bank-num" dir="ltr" aria-label={SUPER_IRAN_CARD}>{groups.map((g, i) => <span key={i}>{g}</span>)}</p>
        <p className="bs-bank-holder"><small>{st.cardHolder}</small><b>{SUPER_IRAN_CARD_HOLDER}</b></p>
      </div>
      <button type="button" className="btn small ghost bs-copy-card" onClick={() => void copy()} data-testid="super-copy-card">{copied ? st.copied : st.copyCard}</button>
    </div>
  );
}

export default function BuySuper({ onBack }: { onBack(): void }) {
  const st = useSuperText(), lang = useLang();
  const email = useCloud((c) => c.user?.email ?? "");
  const active = useStore((s) => isSuperState(s));
  const until = useStore(superUntilOf);
  const [copied, setCopied] = useState(false);
  const [region, setRegionState] = useState<Region>(startRegion);
  const setRegion = (r: Region) => { setRegionState(r); try { localStorage.setItem(REGION_KEY, r); } catch { /* no storage */ } };
  const ir = region === "ir", en = (lang as string) === "en";
  useBack(true, onBack);
  useEffect(() => { void refreshSuper(); }, []);
  const locale = lang === "ps" ? "ps-AF" : (lang as string) === "en" ? "en-GB" : "fa-AF";
  const endText = until >= NO_END ? st.activeNoEnd : st.active(new Date(until).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" }));
  const copy = async () => { try { await navigator.clipboard.writeText(SUPER_CONTACT_PHONE); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* no clipboard */ } };

  return (
    <div className="buy-super" data-testid="buy-super">
      <button className="link-btn back-link" onClick={onBack}>‹ {st.back}</button>
      <div className="bs-region" role="radiogroup" aria-label={st.region} data-testid="super-region">
        <span className="bs-region-pill" data-r={region} aria-hidden="true" />
        <button type="button" role="radio" aria-checked={!ir} className={!ir ? "on" : ""} onClick={() => setRegion("af")} data-testid="region-af">🇦🇫 {st.regionAf}</button>
        <button type="button" role="radio" aria-checked={ir} className={ir ? "on" : ""} onClick={() => setRegion("ir")} data-testid="region-ir">🇮🇷 {st.regionIr}</button>
      </div>
      <header className="bs-hero">
        <span className="bs-aurora" aria-hidden="true" />
        <span className="bs-stars" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i} style={{ ["--i" as string]: i }} />)}</span>
        <span className="bs-ribbon">{st.ribbon}</span>
        <div className="bs-mascot">
          <Live3D who="barfi" mood="celebrate" frame="body" confetti={false} still={<StillArt src="/img/barfi-celebrate.webp" />} label={st.name} />
        </div>
        <span className="bs-badge"><Art name="sparkles" className="art-lead" />{st.name}</span>
        <h1>{st.title}</h1>
        <p className="bs-sub">{st.sub}</p>
        {ir ? (
          <div className="bs-price-card bs-price-ir" data-testid="super-iran-price">
            <span className="bs-special">{st.irSpecial}</span>
            <p className="bs-old"><span className="sr-only">{st.irOld}: </span><s>{money(SUPER_IRAN_PRICE_OLD_TOMAN, en)}</s> {st.irCurrency}</p>
            <div className="bs-price">
              <b className="bs-amount">{money(SUPER_IRAN_PRICE_TOMAN, en)}</b>
              <span className="bs-unit"><span>{st.irCurrency}</span><small>{st.period}</small></span>
            </div>
          </div>
        ) : SUPER_PRICE_AFN !== null && (
          <div className="bs-price-card">
            <span className="sr-only" data-testid="super-price">{st.price(fd(SUPER_PRICE_AFN))}</span>
            <div className="bs-price" aria-hidden="true">
              <b className="bs-amount">{fd(SUPER_PRICE_AFN)}</b>
              <span className="bs-unit"><span>{st.currency}</span><small>{st.period}</small></span>
            </div>
            <p className="bs-perday">{st.perDay(fd(Math.ceil(SUPER_PRICE_AFN / 30)))}</p>
          </div>
        )}
        {active
          ? <p className="bs-active" role="status" data-testid="super-active">{endText} · {st.thanks}</p>
          : <a className="btn bs-cta" href="#bs-how"><span>{st.cta}</span><span className="bs-cta-shine" aria-hidden="true" /></a>}
      </header>

      {/* Another way to Super: a free month for inviting 3 friends with the Super link (hidden until migration 0024). */}
      <div className="bs-super-invite"><SuperInviteBanner variant="section" /></div>

      <section className="bs-plans">
        <div className="card bs-plan bs-super">
          <h2><Art name="sparkles" className="art-lead" />{st.benefitsTitle}</h2>
          <ul>{st.benefits.map((b, i) => <li key={b} style={{ ["--d" as string]: i }}><Icon name="check" />{b}</li>)}</ul>
        </div>
        <div className="card bs-plan bs-free">
          <h2>{st.freeTitle}</h2>
          <ul>{st.free.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      </section>

      <section className="card bs-mission" data-testid="super-mission">
        <span className="bs-heart" aria-hidden="true">💙</span>
        <h2>{st.missionTitle}</h2>
        <p>{st.missionBody}</p>
        <ul>{st.mission.map((m, i) => <li key={m} style={{ ["--d" as string]: i }}><Icon name="check" />{m}</li>)}</ul>
      </section>

      <h2 className="section-title" id="bs-how">{st.howTitle}</h2>
      {!ir && <>
      <div className="card bs-method bs-soon" aria-disabled="true" data-testid="hesabpay-soon">
        <strong>{st.hesabpay}</strong>
        {!SUPER_HESABPAY_READY && <span className="bs-soon-badge">{st.comingSoon}</span>}
      </div>

      <div className="card bs-method bs-credit" data-testid="super-credit">
        <strong>{st.creditTitle}</strong>
        <p>{st.creditBody}</p>
        <p className="bs-phone" dir="ltr"><a href={`tel:${SUPER_CONTACT_PHONE}`}>{SUPER_CONTACT_PHONE_DISPLAY}</a>
          <button type="button" className="btn small ghost" onClick={() => void copy()}>{copied ? st.copied : st.copy}</button></p>
        <p className="bs-warning" role="note" data-testid="super-warning"><Icon name="shield" />{st.warning}</p>
        <a className="btn primary wide bs-wa" href={SUPER_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-testid="super-whatsapp">{st.whatsapp}</a>
        {email && <p className="muted bs-account" dir="auto">{st.yourAccount(email)}</p>}
      </div>

      </>}

      {ir && (
        <div className="card bs-method bs-iran" data-testid="super-iran">
          <strong>{st.cardTitle}</strong>
          <p>{st.cardBody}</p>
          <BankCard st={st} />
          <p className="bs-warning" role="note" data-testid="super-receipt"><Icon name="shield" />{st.receipt}</p>
          <p className="bs-phone" dir="ltr"><a href={`tel:${SUPER_IRAN_PHONE}`}>{SUPER_IRAN_PHONE_DISPLAY}</a></p>
          <a className="btn primary wide bs-wa" href={SUPER_IRAN_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-testid="super-iran-whatsapp">{st.iranWhatsapp}</a>
          {email && <p className="muted bs-account" dir="auto">{st.yourAccount(email)}</p>}
        </div>
      )}

      <div className="card bs-method bs-support" data-testid="super-support">
        <strong>{st.supportTitle}</strong>
        <p>{st.supportBody}</p>
        <p className="bs-mail" dir="ltr"><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
      </div>
    </div>
  );
}
