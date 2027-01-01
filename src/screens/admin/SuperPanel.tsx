// Admin › Super Barfi: analytics (active/expired free and paid Super users, added per month) and the list (search by
// email, filter free/paid and active/expired), add a Super user by email (Free (gift) or Paid and a duration — a number
// and Days/Weeks/Months — are REQUIRED; the end date it gives is shown; optional amount and note), expire now or remove. Super bought in the app is listed read-only. Data and writes:
// admin_super_* (supabase/migrations/0020_super_barfi.sql); before that migration it says which one to run.
import { useCallback, useEffect, useMemo, useState } from "react";
import { superText } from "../../i18n/superPlan";
import { planText } from "../../i18n/plans";
import { fd } from "../../lib/text";
import { looksLikeEmail, type AdminError } from "../../lib/admin";
import {
  addedPerMonth, adminSuperAdd, adminSuperExpire, adminSuperList, adminSuperRemove, endAfter, filterSuper, isActive, parseCount, superCounts,
  type DurationUnit, type GrantPlan, type SuperFilter, type SuperKind, type SuperRow,
} from "../../lib/adminSuper";
import Chart, { type Series } from "./Chart";
import { Pick, Seg } from "./controls";

export default function SuperPanel({ lang, locale, reload, retryText, loadingText }: { lang: string; locale: string; reload: number; retryText: string; loadingText: string }) {
  const st = superText(lang).admin;
  const pa = planText(lang).admin;
  const [rows, setRows] = useState<SuperRow[] | null>(null);
  const [error, setError] = useState<AdminError | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [f, setF] = useState<SuperFilter>({ kind: "all", status: "all", q: "" });
  const [form, setForm] = useState<{ email: string; plan: GrantPlan; kind: SuperKind | null; count: string; unit: DurationUnit; amount: string; note: string }>({ email: "", plan: "super", kind: null, count: "", unit: "months", amount: "", note: "" });

  const load = useCallback(async () => {
    setError(null);
    const r = await adminSuperList();
    if (r.ok) setRows(r.data); else { setRows(null); setError(r.error); }
  }, []);
  useEffect(() => { void load(); }, [load, reload]);

  const ends = endAfter(parseCount(form.count), form.unit);
  const df = useMemo(() => { try { return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }); } catch { return null; } }, [locale]);
  const day = (iso: string) => (df ? df.format(new Date(iso)) : iso.slice(0, 10));
  const counts = useMemo(() => superCounts(rows ?? []), [rows]);
  const months = useMemo(() => addedPerMonth(rows ?? []), [rows]);
  const fmt = useMemo(() => {
    let m: Intl.DateTimeFormat | null = null;
    try { m = new Intl.DateTimeFormat(locale, { month: "short", year: "2-digit", timeZone: "UTC" }); } catch { /* ISO */ }
    return (iso: string) => (m ? m.format(new Date(`${iso}T00:00:00Z`)) : iso.slice(0, 7));
  }, [locale]);
  const series: Series[] = useMemo(() => [
    { key: "gift", label: st.gift, color: "var(--blue)", values: months.map((x) => x.gift) },
    { key: "paid", label: st.paid, color: "var(--green)", values: months.map((x) => x.paid) },
  ], [months, st]);
  const shown = useMemo(() => filterSuper(rows ?? [], f), [rows, f]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!looksLikeEmail(form.email)) return setNote({ ok: false, text: st.invalidEmail });
    if (!form.kind) return setNote({ ok: false, text: st.chooseKind });
    const until = endAfter(parseCount(form.count), form.unit);
    if (!until) return setNote({ ok: false, text: st.durationNeeded });
    const amount = form.kind === "paid" && form.amount.trim() ? Number(form.amount.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))) : null;
    setBusy(true);
    const r = await adminSuperAdd({ email: form.email, plan: form.plan, kind: form.kind, until, amount: amount !== null && Number.isFinite(amount) && amount >= 0 ? amount : null, note: form.note });
    setBusy(false);
    if (r.ok) {
      setForm({ email: "", plan: "super", kind: null, count: "", unit: "months", amount: "", note: "" });
      const used = r.data && typeof r.data === "object" && r.data.code ? r.data : null;
      // 0026: a code with a length decides the end; say it (the list below shows the date).
      const length = used?.grant_unit === "forever" ? pa.codes.forever
        : used?.grant_unit === "months" && used.grant_count ? pa.codes.nMonths(fd(used.grant_count), used.grant_count)
        : used?.grant_unit === "days" && used.grant_count ? pa.codes.nDays(fd(used.grant_count), used.grant_count) : "";
      setNote({ ok: true, text: used ? `${st.added} ${pa.codeApplied(String(used.code), fd(Number(used.final ?? 0)))}${length ? ` ${planText(lang).code.forLength(length)}` : ""}` : st.added });
      void load();
    }
    else setNote({ ok: false, text: r.error === "missing" ? st.missing : r.error === "invalid" ? st.invalidEmail : st.failed });
  };
  const act = async (fn: (e: string) => ReturnType<typeof adminSuperExpire>, email: string, ask: string) => {
    if (!confirm(ask)) return;
    setBusy(true);
    const r = await fn(email);
    setBusy(false);
    if (r.ok) void load(); else setNote({ ok: false, text: st.failed });
  };

  if (error === "missing") return <p className="adm-card adm-note bad adm-migrate" role="status" data-testid="super-missing">{st.missing}</p>;
  if (error) return <p className="adm-note bad" role="status">{st.failed} <button className="adm-link" onClick={() => void load()}>{retryText}</button></p>;
  if (!rows) return <p className="adm-muted">{loadingText}</p>;

  const stat = (val: number, label: string, id: string) => <div className="adm-card adm-stat" data-testid={`super-count-${id}`}><strong>{fd(val)}</strong><span>{label}</span></div>;
  return (
    <div className="adm-super" data-testid="admin-super">
      <h2 className="adm-h2">{st.analytics}</h2>
      <div className="adm-stats">
        {stat(counts.activeGift, st.activeGift, "active-gift")}
        {stat(counts.activePaid, st.activePaid, "active-paid")}
        {stat(counts.expiredGift, st.expiredGift, "expired-gift")}
        {stat(counts.expiredPaid, st.expiredPaid, "expired-paid")}
      </div>
      <Chart title={st.perMonth} kind="stacked" labels={months.map((x) => x.start)} fmtLabel={fmt} empty={st.empty} series={series} />

      <h2 className="adm-h2">{st.add}</h2>
      <form className="adm-card adm-super-form" onSubmit={add} data-testid="super-add">
        <input className="adm-input" size={1} type="email" dir="ltr" inputMode="email" autoComplete="off" placeholder={st.email} aria-label={st.email}
          value={form.email} maxLength={254} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div className="adm-super-kind" role="radiogroup" aria-label={pa.plan} data-testid="super-plan">
          <span>{pa.plan}</span>
          {(["super", "plus"] as const).map((k) => (
            <label key={k} className={`adm-radio ${form.plan === k ? "on" : ""}`}>
              <input type="radio" name="super-plan" value={k} checked={form.plan === k} onChange={() => setForm({ ...form, plan: k })} />{k === "plus" ? pa.plus : pa.super}
            </label>
          ))}
        </div>
        <div className="adm-super-kind" role="radiogroup" aria-label={st.kind} aria-required="true">
          <span>{st.kind}</span>
          {(["gift", "paid"] as const).map((k) => (
            <label key={k} className={`adm-radio ${form.kind === k ? "on" : ""}`}>
              <input type="radio" name="super-kind" value={k} checked={form.kind === k} onChange={() => setForm({ ...form, kind: k })} required />{k === "gift" ? st.gift : st.paid}
            </label>
          ))}
        </div>
        {form.kind === "paid" && <input className="adm-input" size={1} inputMode="decimal" dir="ltr" placeholder={st.amount} aria-label={st.amount} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />}
        <div className="adm-super-duration">
          <label className="adm-pick"><span>{st.duration}</span>
            <input className="adm-input" size={1} type="text" inputMode="numeric" dir="ltr" required aria-required="true" aria-label={st.duration} data-testid="super-count"
              value={form.count} maxLength={4} onChange={(e) => setForm({ ...form, count: e.target.value })} /></label>
          <Pick label="" value={form.unit} onChange={(v) => setForm({ ...form, unit: v as DurationUnit })}
            options={[["days", st.units.days], ["weeks", st.units.weeks], ["months", st.units.months]]} />
        </div>
        {ends && <small className="adm-muted" data-testid="super-ends">{st.endsPreview(day(ends))}</small>}
        <input className="adm-input" size={1} dir="auto" maxLength={300} placeholder={st.note} aria-label={st.note} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        <button className="btn primary small" disabled={busy || !form.email.trim() || !form.kind || !ends}>{st.add}</button>
      </form>
      {note && <p className={`adm-note ${note.ok ? "ok" : "bad"}`} role="status">{note.text}</p>}

      <h2 className="adm-h2">{st.list} · {fd(shown.length)}</h2>
      <div className="adm-super-filters">
        <input className="adm-input" size={1} type="search" dir="ltr" placeholder={st.search} aria-label={st.search} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Seg label={st.kind} value={f.kind} onChange={(v) => setF({ ...f, kind: v as SuperFilter["kind"] })} options={[["all", st.all], ["gift", st.gift], ["paid", st.paid]]} />
        <Seg label={st.active} value={f.status} onChange={(v) => setF({ ...f, status: v as SuperFilter["status"] })} options={[["all", st.all], ["active", st.active], ["expired", st.expired]]} />
      </div>
      {rows.length === 0 ? <p className="adm-muted">{st.empty}</p> : shown.length === 0 ? <p className="adm-muted">{st.none}</p> : (
        <ul className="adm-card adm-list adm-super-list" data-testid="super-list">
          {shown.map((r) => {
            const live = isActive(r);
            return (
              <li key={`${r.source}:${r.plan ?? "super"}:${r.email}`} className={live ? "" : "adm-expired"}>
                <div className="adm-super-main">
                  <span dir="ltr" className="adm-mail">{r.email}</span>
                  <small>
                    <b className={`adm-tag plan-${r.plan ?? "super"}`} data-testid="super-row-plan">{r.plan === "plus" ? pa.plus : pa.super}</b>{" · "}
                    <b className={`adm-tag ${r.kind}`}>{r.kind === "gift" ? st.gift : st.paid}</b>
                    {" · "}{live ? (r.until ? st.endsOn(day(r.until)) : st.noEnd) : st.expired}
                    {r.amount_afn !== null && <> · {st.amountAfn(fd(r.amount_afn))}</>}
                    {r.source === "app" && <> · {st.sourceApp}</>}
                    {r.added_by && <> · <span dir="ltr">{st.addedBy(r.added_by)}</span></>}
                  </small>
                  {r.note && <small dir="auto" className="adm-muted">{r.note}</small>}
                  {!r.has_account && <small className="adm-muted">{st.noAccount}</small>}
                </div>
                {r.source === "admin" && (
                  <span className="adm-super-actions">
                    {live && <button className="adm-link" disabled={busy} onClick={() => void act(adminSuperExpire, r.email, st.confirmExpire(r.email))}>{st.expire}</button>}
                    <button className="adm-link danger" disabled={busy} onClick={() => void act(adminSuperRemove, r.email, st.confirmRemove(r.email))}>{st.remove}</button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
