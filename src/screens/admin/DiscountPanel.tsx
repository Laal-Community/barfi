// Admin › Discount codes: make a code (percent or fixed AFN, for Super, Plus or both, optional max uses and expiry,
// active switch), edit it, turn it off or on, and see each code's stats: uses (paid), learners, waiting for payment,
// total discount, revenue after discount and last use. Data and writes: admin_discount_* (0025); before that migration
// it says which one to run. Codes are never deleted so their stats stay.
import { useCallback, useEffect, useMemo, useState } from "react";
import { planText } from "../../i18n/plans";
import { fd } from "../../lib/text";
import type { AdminError } from "../../lib/admin";
import {
  adminCodeList, adminCodeSave, adminCodeSetActive, codeArgs, codeState, emptyCodeForm, formOf,
  type CodeForm, type CodePlan, type CodeRow,
} from "../../lib/adminDiscount";
import { Seg } from "./controls";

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
    else setNote({ ok: false, text: r.error === "missing" ? x.missing : r.error === "invalid" ? x.badValue : x.failed });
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
        <ul className="adm-list" data-testid="code-list">
          {rows.map((r) => {
            const state = codeState(r);
            return (
              <li key={r.code} className={`adm-card adm-code-card ${state === "on" ? "" : "off"}`} data-testid={`code-${r.code}`}>
                <div className="adm-code-head">
                  <strong dir="ltr">{r.code}</strong>
                  <span className={`adm-pill ${state === "on" ? "on" : "off"}`}>{state === "on" ? x.on : state === "off" ? x.off : x.expired}</span>
                </div>
                <small>
                  {r.kind === "percent" ? x.percentOff(fd(r.value)) : x.afnOff(fd(r.value))}
                  {" · "}{r.plans.map(planName).join(lang === "en" ? ", " : "، ")}
                  {" · "}{r.max_uses == null ? x.noLimit : x.usesOf(fd(r.uses), fd(r.max_uses))}
                  {" · "}{r.expires_at ? day(r.expires_at) : x.noExpiry}
                </small>
                {r.note && <small className="adm-muted" dir="auto">{r.note}</small>}
                <div className="adm-code-stats" data-testid={`code-stats-${r.code}`}>
                  <div><b data-testid="stat-uses">{fd(r.uses)}</b><span>{x.uses}</span></div>
                  <div><b data-testid="stat-users">{fd(r.users)}</b><span>{x.users}</span></div>
                  <div><b data-testid="stat-applied">{fd(r.applied)}</b><span>{x.applied}</span></div>
                  <div><b data-testid="stat-discount">{fd(r.discount_total)}</b><span>{x.discountTotal}</span></div>
                  <div><b data-testid="stat-revenue">{fd(r.revenue)}</b><span>{x.revenue}</span></div>
                  <div><b data-testid="stat-last">{r.last_used ? day(r.last_used) : x.never}</b><span>{x.lastUsed}</span></div>
                </div>
                <span className="adm-super-actions">
                  <button className="adm-link" disabled={busy} onClick={() => { setEditing(r.code); setForm(formOf(r)); setNote(null); window.scrollTo?.({ top: 0, behavior: "smooth" }); }}>{x.edit}</button>
                  <button className="adm-link" disabled={busy} onClick={() => void toggle(r)} data-testid={`code-toggle-${r.code}`}>{r.active ? x.turnOff : x.turnOn}</button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
