// Buy Barfi Super (سوپر برفی): what Super adds over the free plan, its price, HesabPay marked "Coming soon" (disabled,
// no payment code here), and for now buying with mobile credit: the owner's number (one constant in lib/superPlan.ts)
// with a clear warning to message on WhatsApp first. Reached from the tutor's upsell, the out-of-energy screen and
// Profile. Strings in src/i18n/superPlan.ts (fa/ps/en).
// A switch at the top picks Afghanistan (AFN, HesabPay soon, mobile credit) or Iran (toman with a special price, a 3D
// bank card for card to card, receipt and email on WhatsApp). The choice is kept in this browser; the first visit
// starts on Iran when the device's time zone is Tehran.
// Plans (Afghanistan): Barfi Super (99 AFN) or Barfi Plus (49 AFN, everything but ad removal, its limits shown;
// Super's limits are never shown). A discount code is checked and recorded by the server (lib/discount.ts) and the
// WhatsApp message is filled in with the plan, the account email, the code and the price. Iran sells both plans in
// toman (Super 399,000, Plus 199,000 with struck-through regular prices); discount codes are Afghanistan only.
// Jan 2027 (owner): the page was too busy. It is now: country switch, plan pick (Afghanistan only), price, what you get
// (comparison and code folded away), 3 numbered buying steps (Iran: card to card), then one-line mission, invite, support.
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
  SUPER_IRAN_CARD, SUPER_IRAN_CARD_HOLDER, SUPER_IRAN_PRICE_OLD_TOMAN, SUPER_IRAN_PRICE_TOMAN, PLUS_IRAN_PRICE_OLD_TOMAN, PLUS_IRAN_PRICE_TOMAN,
  SUPER_IRAN_OPEN, isSuperState, refreshSuper, superUntilOf,
} from "../lib/superPlan";
import { SuperInviteBanner } from "../components/SuperInvite";
import { usePlanText, type PlanText } from "../i18n/plans";
import { applyDiscount, normCode, whatsappWithText, type DiscountQuote, type PlanId } from "../lib/discount";
import { PLUS_PRICE_AFN } from "../lib/superPrice";
import { barfiPlusOf } from "../store";
import "./buySuper.css";

const NO_END = 253402300799000;
type Region = "af" | "ir";
const REGION_KEY = "barfi.superRegion";
function startRegion(): Region {
  if (!SUPER_IRAN_OPEN) return "af";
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

const PLAN_KEY = "barfi.buyPlan";
function startPlan(): PlanId { try { return localStorage.getItem(PLAN_KEY) === "plus" ? "plus" : "super"; } catch { return "super"; } }

/** The discount code box: apply (server-checked), show the new price, remove. */
/** "30 days", "3 months" or "no end", in the app's language (Admin › Discount codes words). */
function grantText(pt: PlanText, g: { unit: "days" | "months" | "forever"; count: number | null }): string {
  const x = pt.admin.codes;
  return g.unit === "forever" ? x.forever : g.unit === "months" ? x.nMonths(fd(g.count ?? 0), g.count ?? 0) : x.nDays(fd(g.count ?? 0), g.count ?? 0);
}

function CodeBox({ pt, plan, signedIn, quote, onQuote, planName, longDate }: { pt: PlanText; plan: PlanId; signedIn: boolean; quote: DiscountQuote | null; onQuote(q: DiscountQuote | null): void; planName: string; longDate(ms: number): string }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = quote?.ok ? quote : null;
  const apply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!normCode(code)) { onQuote({ ok: false, reason: "not_found" }); return; }
    setBusy(true);
    const q = await applyDiscount(code, plan);
    setBusy(false);
    onQuote(q);
    if (q.ok && q.granted) void refreshSuper(); // a free code with a length switched the plan on: show it now
  };
  return (
    <section className="card bs-code" data-testid="discount-box" aria-labelledby="bs-code-t">
      <h2 id="bs-code-t">{pt.code.label}</h2>
      {ok ? (
        <div className="bs-code-ok" role="status" data-testid="discount-applied">
          <p>{pt.code.applied(ok.code, fd(ok.discount))}</p>
          {ok.granted ? (
            <p className="bs-code-granted" data-testid="discount-granted">
              {ok.granted.until >= NO_END ? pt.code.grantedForever(planName) : pt.code.granted(planName, longDate(ok.granted.until))}
            </p>
          ) : ok.grant && <p className="muted" data-testid="discount-length">{pt.code.forLength(grantText(pt, ok.grant))}</p>}
          {!ok.granted && <button type="button" className="btn small ghost" onClick={() => { onQuote(null); setCode(""); }} data-testid="discount-remove">{pt.code.remove}</button>}
        </div>
      ) : (
        <form className="bs-code-form" onSubmit={apply}>
          <input className="bs-code-input" dir="ltr" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={40}
            placeholder={pt.code.placeholder} aria-label={pt.code.title} value={code} onChange={(e) => setCode(e.target.value)} data-testid="discount-input" />
          <button type="submit" className="btn small primary" disabled={busy || !code.trim()} data-testid="discount-apply">{busy ? pt.code.checking : pt.code.apply}</button>
        </form>
      )}
      {quote && !quote.ok && <p className="bs-code-bad" role="alert" data-testid="discount-error">{pt.code.reasons[quote.reason]}</p>}
      {!signedIn && !quote && <p className="muted bs-code-hint">{pt.code.reasons["sign-in"]}</p>}
    </section>
  );
}

/** Free, Plus and Super side by side. Super's row says "more" with no numbers (owner rule). */
function Compare({ pt, prices }: { pt: PlanText; prices?: { plus: string; super: string } }) {
  // In Iran the first row (the 30-day price) shows toman instead of AFN.
  const rows = prices ? pt.compareRows.map((r, i) => (i === 0 ? { ...r, ...prices } : r)) : pt.compareRows;
  return (
    <section className="card bs-compare" data-testid="plan-compare" aria-labelledby="bs-cmp-t">
      <h2 id="bs-cmp-t">{pt.compareTitle}</h2>
      <div className="bs-cmp-scroll">
        <table>
          <thead><tr><th scope="col"><span className="sr-only">{pt.compareTitle}</span></th><th scope="col">{pt.code.free}</th><th scope="col">{pt.plusTab}</th><th scope="col">{pt.superTab}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.free}</td><td>{r.plus}</td><td>{r.super}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

export default function BuySuper({ onBack }: { onBack(): void }) {
  const st = useSuperText(), lang = useLang(), pt = usePlanText();
  const plusActiveNow = useStore((s) => barfiPlusOf(s));
  const plusUntil = useStore((s) => s.barfiPlusUntil ?? 0);
  const [plan, setPlanState] = useState<PlanId>(startPlan);
  const [quote, setQuote] = useState<DiscountQuote | null>(null);
  const setPlan = (p: PlanId) => { setPlanState(p); setQuote(null); try { localStorage.setItem(PLAN_KEY, p); } catch { /* no storage */ } };
  const email = useCloud((c) => c.user?.email ?? "");
  const active = useStore((s) => isSuperState(s));
  const until = useStore(superUntilOf);
  const [copied, setCopied] = useState(false);
  const [region, setRegionState] = useState<Region>(startRegion);
  const setRegion = (r: Region) => { setRegionState(r); try { localStorage.setItem(REGION_KEY, r); } catch { /* no storage */ } };
  const ir = region === "ir", en = (lang as string) === "en";
  const isPlus = plan === "plus";
  const irOld = isPlus ? PLUS_IRAN_PRICE_OLD_TOMAN : SUPER_IRAN_PRICE_OLD_TOMAN, irNow = isPlus ? PLUS_IRAN_PRICE_TOMAN : SUPER_IRAN_PRICE_TOMAN;
  const list = isPlus ? PLUS_PRICE_AFN : SUPER_PRICE_AFN;
  const okQuote = !ir && quote?.ok && quote.plan === (isPlus ? "plus" : "super") ? quote : null;
  const price = okQuote ? okQuote.final : list;
  const waText = pt.waMessage(isPlus ? pt.plusName : st.name, email, okQuote?.code ?? null, en ? String(price) : fd(price));
  useBack(true, onBack);
  useEffect(() => { void refreshSuper(); }, []);
  const locale = lang === "ps" ? "ps-AF" : (lang as string) === "en" ? "en-GB" : "fa-AF";
  const longDate = (ms: number) => new Date(ms).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
  const endText = until >= NO_END ? st.activeNoEnd : st.active(longDate(until));
  const plusEndText = plusUntil >= NO_END ? pt.plusActiveNoEnd : pt.plusActive(longDate(plusUntil));
  const copy = async () => { try { await navigator.clipboard.writeText(SUPER_CONTACT_PHONE); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* no clipboard */ } };

  return (
    <div className="buy-super" data-testid="buy-super">
      <button className="link-btn back-link" onClick={onBack}>‹ {st.back}</button>
      {SUPER_IRAN_OPEN && (<>
      <div className="bs-region" role="radiogroup" aria-label={st.region} data-testid="super-region">
        <span className="bs-region-pill" data-r={region} aria-hidden="true" />
        <button type="button" role="radio" aria-checked={!ir} className={!ir ? "on" : ""} onClick={() => setRegion("af")} data-testid="region-af">🇦🇫 {st.regionAf}</button>
        <button type="button" role="radio" aria-checked={ir} className={ir ? "on" : ""} onClick={() => setRegion("ir")} data-testid="region-ir">🇮🇷 {st.regionIr}</button>
      </div>
      </>)}
      <div className="bs-region bs-plan-pick" role="radiogroup" aria-label={pt.pick} data-testid="plan-pick">
          <span className="bs-region-pill" data-r={plan === "plus" ? "ir" : "af"} aria-hidden="true" />
          <button type="button" role="radio" aria-checked={plan === "super"} className={plan === "super" ? "on" : ""} onClick={() => setPlan("super")} data-testid="plan-super">{pt.superTab}</button>
          <button type="button" role="radio" aria-checked={plan === "plus"} className={plan === "plus" ? "on" : ""} onClick={() => setPlan("plus")} data-testid="plan-plus">{pt.plusTab}</button>
      </div>
      <header className={`bs-hero ${isPlus ? "bs-hero-plus" : ""}`} data-plan={isPlus ? "plus" : "super"}>
        <span className="bs-aurora" aria-hidden="true" />
        <span className="bs-stars" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i} style={{ ["--i" as string]: i }} />)}</span>
        <div className="bs-mascot">
          <Live3D who="barfi" mood="celebrate" frame="body" confetti={false} still={<StillArt src="/img/barfi-celebrate.webp" />} label={st.name} />
        </div>
        <h1>{isPlus ? pt.plusTitle : st.title}</h1>
        <p className="bs-sub">{isPlus ? pt.plusSub : st.sub}</p>
        {ir ? (
          <div className="bs-price-card bs-price-ir" data-testid="super-iran-price">
            <span className="bs-special">{st.irSpecial}</span>
            <p className="bs-old"><span className="sr-only">{st.irOld}: </span><s>{money(irOld, en)}</s> {st.irCurrency}</p>
            <div className="bs-price">
              <b className="bs-amount">{money(irNow, en)}</b>
              <span className="bs-unit"><span>{st.irCurrency}</span><small>{st.period}</small></span>
            </div>
          </div>
        ) : SUPER_PRICE_AFN !== null && (
          <div className="bs-price-card">
            <span className="sr-only" data-testid="super-price">{st.price(fd(price))}</span>
            {okQuote && <p className="bs-old" data-testid="price-old"><span className="sr-only">{pt.code.oldPrice}: </span><s>{fd(list)}</s> {st.currency}</p>}
            <div className="bs-price" aria-hidden="true" data-testid="price-now">
              <b className="bs-amount">{fd(price)}</b>
              <span className="bs-unit"><span>{st.currency}</span><small>{st.period}</small></span>
            </div>
            {price > 0 && <p className="bs-perday">{st.perDay(fd(Math.ceil(price / 30)))}</p>}
          </div>
        )}
        {!SUPER_IRAN_OPEN && <span className="bs-afonly" data-testid="super-af-only">{st.afOnly}</span>}
        {active
          ? <p className="bs-active" role="status" data-testid="super-active">{endText} · {st.thanks}</p>
          : plusActiveNow && isPlus
            ? <p className="bs-active" role="status" data-testid="plus-active">{plusEndText} · {st.thanks}</p>
            : <a className="btn bs-cta" href="#bs-how"><span>{isPlus ? pt.plusCta : st.cta}</span><span className="bs-cta-shine" aria-hidden="true" /></a>}
      </header>

      <section className="bs-plans">
        {isPlus ? (
          <div className="card bs-plan bs-plus" data-testid="plus-details">
            <h2><Art name="sparkles" className="art-lead" />{pt.plusBenefitsTitle}</h2>
            <ul>{pt.plusBenefits.map((b, i) => <li key={b} style={{ ["--d" as string]: i }}><Icon name="check" />{b}</li>)}</ul>
            <p className="bs-ads" role="note" data-testid="plus-ads">{pt.plusAds}</p>
          </div>
        ) : (
          <div className="card bs-plan bs-super" data-testid="super-details">
            <h2><Art name="sparkles" className="art-lead" />{st.benefitsTitle}</h2>
            <ul>{st.benefits.map((b, i) => <li key={b} style={{ ["--d" as string]: i }}><Icon name="check" />{b}</li>)}</ul>
          </div>
        )}
      </section>

      <details className="bs-fold"><summary>{st.compareOpen}</summary>
        <Compare pt={pt} prices={ir ? { plus: `${money(PLUS_IRAN_PRICE_TOMAN, en)} ${st.irCurrency}`, super: `${money(SUPER_IRAN_PRICE_TOMAN, en)} ${st.irCurrency}` } : undefined} /></details>

      {!ir && <details className="bs-fold" open={quote ? true : undefined}><summary>{st.codeAsk}</summary>
        <CodeBox key={plan} pt={pt} plan={isPlus ? "plus" : "super"} signedIn={!!email} quote={quote} onQuote={setQuote} planName={isPlus ? pt.plusName : st.name} longDate={longDate} /></details>}

      {!ir && (
        <section className="card bs-method bs-credit" id="bs-how" data-testid="super-credit">
          <h2>{st.howTitle}</h2>
          <ol className="bs-steps">
            <li>
              <p data-testid="super-warning">{st.steps[0]}</p>
              {okQuote && !okQuote.granted && <p className="bs-warning" role="note" data-testid="discount-tell">{pt.code.tellUs}</p>}
              <a className="btn primary wide bs-wa" href={whatsappWithText(SUPER_WHATSAPP_URL, waText)} target="_blank" rel="noopener noreferrer" data-testid="super-whatsapp">{st.whatsapp}</a>
              {email && <p className="muted bs-account" dir="auto">{st.yourAccount(email)}</p>}
            </li>
            <li>
              <p>{st.steps[1]}</p>
              <p className="bs-phone" dir="ltr"><a href={`tel:${SUPER_CONTACT_PHONE}`}>{SUPER_CONTACT_PHONE_DISPLAY}</a>
                <button type="button" className="btn small ghost" onClick={() => void copy()}>{copied ? st.copied : st.copy}</button></p>
            </li>
            <li><p>{st.steps[2]}</p></li>
          </ol>
          {!SUPER_HESABPAY_READY && <p className="muted bs-soon-line" aria-disabled="true" data-testid="hesabpay-soon">{st.hesabpaySoon}</p>}
        </section>
      )}

      {ir && (<>
        <h2 className="section-title" id="bs-how">{st.howTitle}</h2>
        <div className="card bs-method bs-iran" data-testid="super-iran">
          <strong>{st.cardTitle}</strong>
          <p>{st.cardBody}</p>
          <BankCard st={st} />
          <p className="bs-warning" role="note" data-testid="super-receipt"><Icon name="shield" />{st.receipt}</p>
          <p className="bs-phone" dir="ltr"><a href={`tel:${SUPER_IRAN_PHONE}`}>{SUPER_IRAN_PHONE_DISPLAY}</a></p>
          <a className="btn primary wide bs-wa" href={SUPER_IRAN_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-testid="super-iran-whatsapp">{st.iranWhatsapp}</a>
          {email && <p className="muted bs-account" dir="auto">{st.yourAccount(email)}</p>}
        </div>
      </>)}

      <p className="bs-mission-line" data-testid="super-mission">{st.missionShort}</p>

      {/* Another way to Super: a free month for inviting 3 friends with the Super link (hidden until migration 0024). */}
      <div className="bs-super-invite"><SuperInviteBanner variant="section" /></div>

      <p className="muted bs-support" data-testid="super-support">{st.supportBody} <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr">{SUPPORT_EMAIL}</a></p>
    </div>
  );
}
