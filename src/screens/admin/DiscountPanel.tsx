// Admin › Discount codes: make a code (percent or fixed AFN, for Super, Plus or both, optional max uses and expiry,
// active switch), edit it, turn it off or on, and see each code's stats: uses (paid), learners, waiting for payment,
// total discount, revenue after discount and last use. Data and writes: admin_discount_* (0025); before that migration
// it says which one to run. Codes are never deleted so their stats stay.
// 0026: each code says how long the plan it gives lasts (days, months or no end; empty = the plan's usual length),
// shown in its line, e.g. «۱۰۰٪ تخفیف · برفی پلاس · ۳۰ روز رایگان».
// Phones (360-430px, RTL): the card is one column; the code name is cut with an ellipsis and a tap copies it and shows
// it in full; the stats are a 2-column grid (3 from 560px); Edit and Turn off sit on their own row, always visible.
import { useCallback, useEffect, useMemo, useState } from "react";
import { planText } from "../../i18n/plans";
import { fd } from "../../lib/text";
import type { AdminError } from "../../lib/admin";
import {
  adminCodeList, adminCodeSave, adminCodeSetActive, codeArgs, codeState, emptyCodeForm, formOf, isFreeCode,
  type CodeForm, type CodePlan, type CodeRow, type GrantUnit,
} from "../../lib/adminDiscount";
import { Seg } from "./controls";
import { PLUS_PRICE_AFN, SUPER_PRICE_AFN } from "../../lib/superPrice";

/** The length a code gives, in words: "30 days", "3 months", "No end", or the usual length. */
export function lengthText(x: ReturnType<typeof planText>["admin"]["codes"], r: Pick<CodeRow, "grant_unit" | "grant_count">): string {
  if (r.grant_unit === "forever") return x.forever;
  if (r.grant_unit === "days" && r.grant_count) return x.nDays(fd(r.grant_count), r.grant_count);
  if (r.grant_unit === "months" && r.grant_count) return x.nMonths(fd(r.grant_count), r.grant_count);
  return x.lengthUsual;
}
const PRICES = { super: SUPER_PRICE_AFN, plus: PLUS_PRICE_AFN } as const;

/** The code's name: one line with an ellipsis; a tap copies it and shows it in full (long codes break). */
function CodeName({ code, copyText, copiedText }: { code: string; copyText: string; copiedText: string }) {
  const [full, setFull] = useState(false);
  const [copied, setCopied] = useState(false);
  const tap = async () => {
    setFull(true);
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* no clipboard: the full code is shown */ }
  };
  return (
    <button type="button" className={`adm-code-name ${full ? "full" : ""}`} dir="ltr" title={code} aria-label={`${copyText}: ${code}`} onClick={() => void tap()} data-testid={`code-name-${code}`}>
      <strong>{code}</strong>
      {copied && <span className="adm-code-copied" role="status">{copiedText}</span>}
    </button>
  );
}

export default function DiscountPanel({ lang, locale, reload, retryText, loadingText }: { lang: string; locale: string; reload: number; retryText: string; loadingText: string }) {
  const pt = planText(lang), x = pt.admin.codes;
  const [rows, setRows] = useState<CodeRow[] | null>(null);
  const [error, setError] = useState<AdminError | null>(null);
  const [form, setForm] = useState<CodeForm>(emptyCodeForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const r = await adminCodeList();
    if (r.ok) setRows(r.data); else { setRows(null); setError(r.error); }
  }, []);
  useEffect(() => { void load(); }, [load, reload]);

  const df = useMemo(() => { try { return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Asia/Kabul" }); } catch { return null; } }, [locale]);
  const day = (iso: string) => (df ? df.format(new Date(iso)) : iso.slice(0, 10));
  const planName = (p: CodePlan) => (p === "plus" ? pt.admin.plus : pt.admin.super);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const a = codeArgs(form);
    if (!a.ok) return setNote({ ok: false, text: x[a.problem] });
    setBusy(true);
    const r = await adminCodeSave(a.args);
    setBusy(false);
    if (r.ok) { setForm(emptyCodeForm()); setEditing(null); setNote({ ok: true, text: x.saved }); void load(); }
    else setNote({ ok: false, text: r.error === "missing" ? (a.args.p_grant_unit != null ? x.lengthMissing : x.missing) : r.error === "invalid" ? x.badValue : x.failed });
  };
  const toggle = async (r: CodeRow) => {
    setBusy(true);
    const res = await adminCodeSetActive(r.code, !r.active);
    setBusy(false);
    if (res.ok) void load(); else setNote({ ok: false, text: x.failed });
  };
  const togglePlan = (p: CodePlan) => setForm((f) => ({ ...f, plans: f.plans.includes(p) ? f.plans.filter((q) => q !== p) : [...f.plans, p] }));

  if (error === "missing") return <p className="adm-card adm-note bad adm-migrate" role="status" data-testid="codes-missing">{x.missing}</p>;
  if (error) return <p className="adm-note bad" role="status">{x.failed} <button className="adm-link" onClick={() => void load()}>{retryText}</button></p>;
  if (!rows) return <p className="adm-muted">{loadingText}</p>;

  return (
    <div className="adm-codes" data-testid="admin-codes">
      <h2 className="adm-h2">{editing ? `${x.edit} · ${editing}` : x.new}</h2>
      <form className="adm-card adm-codes-form" onSubmit={save} data-testid="code-form">
        <input className="adm-input" size={1} dir="ltr" autoCapitalize="characters" autoComplete="off" maxLength={32} placeholder={x.code} aria-label={x.code}
          value={form.code} readOnly={!!editing} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} data-testid="code-code" />
        <div className="adm-codes-row">
          <Seg label={x.kind} value={form.kind} onChange={(v) => setForm({ ...form, kind: v === "amount" ? "amount" : "percent" })} options={[["percent", x.percent], ["amount", x.amount]]} />
          <input className="adm-input" size={1} inputMode="decimal" dir="ltr" placeholder={x.value} aria-label={x.value} value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })} data-testid="code-value" />
        </div>
        <div className="adm-super-kind" role="group" aria-label={x.plans}>
          <span>{x.plans}</span>
          {(["super", "plus"] as const).map((p) => (
            <label key={p} className={`adm-radio ${form.plans.includes(p) ? "on" : ""}`}>
              <input type="checkbox" checked={form.plans.includes(p)} onChange={() => togglePlan(p)} data-testid={`code-plan-${p}`} />{planName(p)}
            </label>
          ))}
        </div>
        <div className="adm-codes-row">
          <label className="adm-pick"><span>{x.maxUses}</span>
            <input className="adm-input" size={1} inputMode="numeric" dir="ltr" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} data-testid="code-max" /></label>
          <label className="adm-pick"><span>{x.expires}</span>
            <input className="adm-input" size={1} type="date" dir="ltr" value={form.expires} onChange={(e) => setForm({ ...form, expires: e.target.value })} data-testid="code-expires" /></label>
        </div>
        <div className={`adm-code-length ${form.lengthUnit === "forever" ? "forever" : ""}`} role="group" aria-label={x.length} data-testid="code-length">
          <span className="adm-code-length-t">{x.length}</span>
          <Seg label={x.length} value={form.lengthUnit} onChange={(v) => setForm({ ...form, lengthUnit: (v === "months" || v === "forever" ? v : "days") as GrantUnit })}
            options={[["days", x.days], ["months", x.months], ["forever", x.forever]]} />
          {form.lengthUnit !== "forever" && (
            <input className="adm-input" size={1} inputMode="numeric" dir="ltr" placeholder={x.count} aria-label={`${x.length} (${form.lengthUnit === "months" ? x.months : x.days})`}
              value={form.lengthCount} onChange={(e) => setForm({ ...form, lengthCount: e.target.value })} data-testid="code-length-count" />
          )}
          <small className="adm-muted">{x.lengthHint}</small>
        </div>
        <label className="adm-radio"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} data-testid="code-active" />{x.active}</label>
        <input className="adm-input" size={1} dir="auto" maxLength={300} placeholder={x.note} aria-label={x.note} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        <div className="adm-codes-row">
          <button className="btn primary small" disabled={busy || !form.code.trim() || !form.value.trim()} data-testid="code-save">{x.save}</button>
          {editing && <button type="button" className="btn ghost small" onClick={() => { setEditing(null); setForm(emptyCodeForm()); }}>{x.cancel}</button>}
        </div>
      </form>
      {note && <p className={`adm-note ${note.ok ? "ok" : "bad"}`} role="status" data-testid="code-note">{note.text}</p>}

      <h2 className="adm-h2">{x.title} · {fd(rows.length)}</h2>
      {rows.length === 0 ? <p className="adm-muted">{x.empty}</p> : (
        <ul className="adm-code-list" data-testid="code-list">
          {rows.map((r) => {
            const state = codeState(r);
            return (
              <li key={r.code} className={`adm-card adm-code-card ${state === "on" ? "" : "off"}`} data-testid={`code-${r.code}`}>
                <div className="adm-code-head">
                  <CodeName code={r.code} copyText={x.copy} copiedText={x.copied} />
                  <span className={`adm-pill ${state === "on" ? "on" : "off"}`}>{state === "on" ? x.on : state === "off" ? x.off : x.expired}</span>
                </div>
                <p className="adm-code-line" data-testid={`code-line-${r.code}`}>
                  {[
                    r.kind === "percent" ? x.percentOff(fd(r.value)) : x.afnOff(fd(r.value)),
                    r.plans.map(planName).join(lang === "en" ? ", " : "، "),
                    isFreeCode(r, PRICES) && r.grant_unit ? x.freeFor(lengthText(x, r)) : lengthText(x, r),
                    r.max_uses == null ? x.noLimit : x.usesOf(fd(r.uses), fd(r.max_uses)),
                    r.expires_at ? day(r.expires_at) : x.noExpiry,
                  ].map((t, i) => <span key={i} className="adm-code-bit">{i > 0 && <span className="adm-code-sep" aria-hidden="true"> · </span>}{t}</span>)}
                </p>
                {r.note && <small className="adm-muted adm-code-note" dir="auto">{r.note}</small>}
                <div className="adm-code-stats" data-testid={`code-stats-${r.code}`}>
                  <div><b data-testid="stat-uses">{fd(r.uses)}</b><span>{x.uses}</span></div>
                  <div><b data-testid="stat-users">{fd(r.users)}</b><span>{x.users}</span></div>
                  <div><b data-testid="stat-applied">{fd(r.applied)}</b><span>{x.applied}</span></div>
                  <div><b data-testid="stat-discount">{fd(r.discount_total)}</b><span>{x.discountTotal}</span></div>
                  <div><b data-testid="stat-revenue">{fd(r.revenue)}</b><span>{x.revenue}</span></div>
                  <div><b data-testid="stat-last">{r.last_used ? day(r.last_used) : x.never}</b><span>{x.lastUsed}</span></div>
                </div>
                <div className="adm-code-actions" data-testid={`code-actions-${r.code}`}>
                  <button type="button" className="btn small ghost" disabled={busy} onClick={() => { setEditing(r.code); setForm(formOf(r)); setNote(null); window.scrollTo?.({ top: 0, behavior: "smooth" }); }} data-testid={`code-edit-${r.code}`}>{x.edit}</button>
                  <button type="button" className={`btn small ghost ${r.active ? "adm-danger" : ""}`} disabled={busy} onClick={() => void toggle(r)} data-testid={`code-toggle-${r.code}`}>{r.active ? x.turnOff : x.turnOn}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
