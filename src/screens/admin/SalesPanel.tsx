// Sales on the admin page: summary cards, revenue over time, top products and the latest purchases with a CSV
// download. Data: admin_sales(p_days) (supabase/migrations/0013_admin_sales.sql), read-only. Without that function
// on the server yet it says which migration to run; with no purchase ever, a friendly empty state.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { OpsText } from "../../i18n/ops";
import { fd } from "../../lib/text";
import {
  adminSales, noSalesYet, salesCsv, salesSeries, statusCount, SALES_RANGE_DAYS,
  type SalesInterval, type SalesRange, type SalesReport,
} from "../../lib/adminSales";
import type { AdminError } from "../../lib/admin";
import Chart, { type Series } from "./Chart";
import { Seg } from "./controls";
import { useWidth } from "./useWidth";

type S = OpsText["sales"];
const TABLE_MIN = 640;

export const money = (n: number, s: S) => s.afn(fd(Math.round(n).toLocaleString("en-US")));

export default function SalesPanel({ s, locale, failedText, retryText, loadingText, reload }: {
  s: S; locale: string; failedText: string; retryText: string; loadingText: string; reload: number;
}) {
  const [range, setRange] = useState<SalesRange>("30d");
  const [interval, setStep] = useState<SalesInterval>("day");
  const [report, setReport] = useState<SalesReport | null>(null);
  const [error, setError] = useState<AdminError | null>(null);
  const [box, width] = useWidth<HTMLDivElement>(TABLE_MIN);

  const load = useCallback(async () => {
    setError(null);
    const r = await adminSales(SALES_RANGE_DAYS[range]);
    if (r.ok) setReport(r.data); else { setReport(null); setError(r.error); }
  }, [range]);
  useEffect(() => { void load(); }, [load, reload]);

  const df = useMemo(() => { try { return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }); } catch { return null; } }, [locale]);
  const when = (iso: string | null) => (!iso ? "—" : df ? df.format(new Date(iso)) : iso.slice(0, 16));
  const points = useMemo(() => (report ? salesSeries(report, interval) : []), [report, interval]);
  const labels = useMemo(() => points.map((p) => p.start), [points]);
  const fmt = useMemo(() => {
    let f: Intl.DateTimeFormat | null = null;
    try { f = new Intl.DateTimeFormat(locale, interval === "month" ? { month: "short", year: "2-digit", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" }); } catch { /* ISO */ }
    return (iso: string) => (f ? f.format(new Date(`${iso}T00:00:00Z`)) : iso);
  }, [locale, interval]);
  const series = useMemo(() => ({
    revenue: [{ key: "revenue", label: s.chartRevenue, color: "var(--green)", values: points.map((p) => Math.round(p.revenue)) }] as Series[],
    count: [{ key: "count", label: s.chartCount, color: "var(--blue)", values: points.map((p) => p.count) }] as Series[],
  }), [points, s]);

  if (error === "missing") return <p className="adm-card adm-note bad adm-migrate" role="status">{s.missing}</p>;
  if (error) return <p className="adm-note bad" role="status">{failedText} <button className="adm-link" onClick={() => void load()}>{retryText}</button></p>;
  if (!report) return <p className="adm-muted">{loadingText}</p>;
  if (noSalesYet(report)) {
    return (
      <div className="adm-card adm-empty-state admin-sales-empty">
        <span className="adm-empty-icon" aria-hidden="true">🛍️</span>
        <b>{s.emptyTitle}</b>
        <p>{s.emptyBody}</p>
      </div>
    );
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([salesCsv(report.recent)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `barfi-purchases-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const t = report.totals;
  const card = (val: string, label: string, cls = "") => <div className={`adm-card adm-stat ${cls}`}><strong>{val}</strong><span>{label}</span></div>;
  const product = (p: string) => s.products[p] ?? p;
  const pill = (st: string) => <span className={`adm-pill st-${st}`}>{s.status[st] ?? st}</span>;
  const wide = width >= TABLE_MIN;

  return (
    <section className="adm-sales admin-sales" ref={box}>
      <div className="adm-controls">
        <Seg label={s.range} value={range} onChange={(v) => setRange(v as SalesRange)}
          options={[["7d", s.range7], ["30d", s.range30], ["90d", s.range90], ["365d", s.range365]]} />
        <Seg label={s.interval} value={interval} onChange={(v) => setStep(v as SalesInterval)}
          options={[["day", s.day], ["week", s.week], ["month", s.month]]} />
      </div>
      <div className="adm-stats">
        {card(money(t.revenue, s), s.revenue)}
        {card(fd(t.paid), s.paid)}
        {card(fd(t.buyers), s.buyers)}
        {card(money(t.average, s), s.average)}
        {card(fd(t.count), s.started)}
        {card(fd(statusCount(report, "pending")), s.pending)}
        {card(fd(statusCount(report, "review")), s.review, statusCount(report, "review") ? "warn" : "")}
        {card(fd(statusCount(report, "failed")), s.failed)}
      </div>
      <small className="adm-muted adm-updated">{s.allTime(money(report.all_time.revenue, s), fd(report.all_time.paid))}</small>

      <div className="adm-charts">
        <Chart title={s.chartRevenue} headline={money(t.revenue, s)} kind="bars" labels={labels} fmtLabel={fmt} empty={s.noneInRange} series={series.revenue} />
        <Chart title={s.chartCount} headline={fd(t.paid)} kind="bars" labels={labels} fmtLabel={fmt} empty={s.noneInRange} series={series.count} />
      </div>

      <h2 className="adm-h2">{s.topProducts}</h2>
      {report.top_products.length ? (
        <ul className="adm-card adm-list">
          {report.top_products.map((p) => (
            <li key={p.product}><b>{product(p.product)}</b><small>{s.count(fd(p.count))} · {money(p.revenue, s)}</small></li>
          ))}
        </ul>
      ) : <p className="adm-card adm-empty">{s.noneInRange}</p>}

      <div className="adm-bar">
        <h2 className="adm-h2">{s.recent}</h2>
        <button type="button" className="adm-link" disabled={!report.recent.length} onClick={download}>{s.exportCsv}</button>
      </div>
      {wide ? (
        <div className="adm-card adm-table-wrap">
          <table className="adm-table admin-sales-table">
            <thead><tr><th>{s.colDate}</th><th>{s.colBuyer}</th><th>{s.colProduct}</th><th>{s.colStatus}</th><th>{s.colAmount}</th><th>{s.colTransaction}</th></tr></thead>
            <tbody>
              {report.recent.map((p) => (
                <tr key={p.id}>
                  <td>{when(p.created_at)}</td>
                  <td className="adm-mail" dir="ltr" title={p.email ?? ""}>{p.email ?? "—"}</td>
                  <td>{product(p.product)}</td>
                  <td>{pill(p.status)}</td>
                  <td>{money(p.paid_amount ?? p.amount_afn, s)}</td>
                  <td dir="ltr"><small>{p.transaction_id ?? "—"}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="adm-cards">
          {report.recent.map((p) => (
            <li key={p.id} className="adm-card adm-user adm-purchase">
              <div className="adm-user-head"><b className="adm-grow">{product(p.product)}</b>{pill(p.status)}</div>
              <div className="adm-mail" dir="ltr" title={p.email ?? ""}>{p.email ?? "—"}</div>
              <div className="adm-dates"><span>{when(p.created_at)}</span><b>{money(p.paid_amount ?? p.amount_afn, s)}</b></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
