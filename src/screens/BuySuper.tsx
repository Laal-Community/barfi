// Buy Barfi Super (سوپر برفی): what Super adds over the free plan, its price, HesabPay marked "Coming soon" (disabled,
// no payment code here), and for now buying with mobile credit: the owner's number (one constant in lib/superPlan.ts)
// with a clear warning to message on WhatsApp first. Reached from the tutor's upsell, the out-of-energy screen and
// Profile. Strings in src/i18n/superPlan.ts (fa/ps/en).
import { useEffect, useState } from "react";
import { Art, Icon, useLang } from "../components/ui";
import { useSuperText } from "../i18n/superPlan";
import { useCloud } from "../lib/supabase";
import { useStore } from "../store";
import { fd } from "../lib/text";
import { useBack } from "../lib/back";
import {
  SUPER_CONTACT_PHONE, SUPER_CONTACT_PHONE_DISPLAY, SUPER_HESABPAY_READY, SUPER_PRICE_AFN, SUPER_WHATSAPP_URL,
  SUPER_IRAN_PHONE, SUPER_IRAN_PHONE_DISPLAY, SUPER_IRAN_WHATSAPP_URL, SUPPORT_EMAIL,
  isSuperState, refreshSuper, superUntilOf,
} from "../lib/superPlan";
import "./buySuper.css";

const NO_END = 253402300799000;

export default function BuySuper({ onBack }: { onBack(): void }) {
  const st = useSuperText(), lang = useLang();
  const email = useCloud((c) => c.user?.email ?? "");
  const active = useStore((s) => isSuperState(s));
  const until = useStore(superUntilOf);
  const [copied, setCopied] = useState(false);
  useBack(true, onBack);
  useEffect(() => { void refreshSuper(); }, []);
  const locale = lang === "ps" ? "ps-AF" : (lang as string) === "en" ? "en-GB" : "fa-AF";
  const endText = until >= NO_END ? st.activeNoEnd : st.active(new Date(until).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" }));
  const copy = async () => { try { await navigator.clipboard.writeText(SUPER_CONTACT_PHONE); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* no clipboard */ } };

  return (
    <div className="buy-super" data-testid="buy-super">
      <button className="link-btn back-link" onClick={onBack}>‹ {st.back}</button>
      <header className="bs-hero card">
        <span className="bs-badge"><Art name="sparkles" className="art-lead" />{st.name}</span>
        <h1>{st.title}</h1>
        <p>{st.sub}</p>
        {SUPER_PRICE_AFN !== null && <p className="bs-price" data-testid="super-price">{st.price(fd(SUPER_PRICE_AFN))}</p>}
        {active && <p className="bs-active" role="status" data-testid="super-active">{endText}</p>}
      </header>

      <section className="bs-plans">
        <div className="card bs-plan bs-super">
          <h2>{st.benefitsTitle}</h2>
          <ul>{st.benefits.map((b) => <li key={b}><Icon name="check" />{b}</li>)}</ul>
        </div>
        <div className="card bs-plan">
          <h2>{st.freeTitle}</h2>
          <ul>{st.free.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      </section>

      <h2 className="section-title">{st.howTitle}</h2>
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

      <div className="card bs-method bs-iran" data-testid="super-iran">
        <strong>{st.iranTitle}</strong>
        <p>{st.iranBody}</p>
        <p className="bs-phone" dir="ltr"><a href={`tel:${SUPER_IRAN_PHONE}`}>{SUPER_IRAN_PHONE_DISPLAY}</a></p>
        <a className="btn primary wide bs-wa" href={SUPER_IRAN_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" data-testid="super-iran-whatsapp">{st.iranWhatsapp}</a>
      </div>

      <div className="card bs-method bs-support" data-testid="super-support">
        <strong>{st.supportTitle}</strong>
        <p>{st.supportBody}</p>
        <p className="bs-mail" dir="ltr"><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
      </div>
    </div>
  );
}
