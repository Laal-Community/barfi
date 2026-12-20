// Learner growth on the admin page: total learners, new sign-ups, sign-ups by plan, and daily active learners,
// with range, step, plan and sign-in-method filters. Data: admin_users() and admin_activity().
import { useEffect, useMemo, useState } from "react";
import type { ExtraText } from "../../i18n/extra";
import { fd } from "../../lib/text";
import {
  activeByBucket, activityDays, adminActivity, growth, DEFAULT_GROWTH,
  type ActivityDay, type AdminUser, type GrowthFilter, type Interval, type Range,
} from "../../lib/adminUsers";
import Chart from "./Chart";

type X = ExtraText["admin"];

export default function GrowthCharts({ rows, x, locale, providers }: { rows: AdminUser[]; x: X; locale: string; providers: string[] }) {
  const [f, setF] = useState<GrowthFilter>(DEFAULT_GROWTH);
  const [activity, setActivity] = useState<ActivityDay[] | null>(null);
  const days = activityDays(f, rows);

  useEffect(() => {
    let live = true;
    void adminActivity(days).then((r) => { if (live) setActivity(r.ok ? r.data : []); });
    return () => { live = false; };
  }, [days]);

  const buckets = useMemo(() => growth(rows, f), [rows, f]);
  const active = useMemo(() => {
    const by = new Map(activeByBucket(activity ?? [], f.interval).map((a) => [a.start, a.learners]));
    return buckets.map((b) => by.get(b.start) ?? 0);
  }, [activity, buckets, f.interval]);

  const labels = buckets.map((b) => b.start);
  const fmt = (iso: string) => {
    try {
      const d = new Date(`${iso}T00:00:00Z`);
      return d.toLocaleDateString(locale, f.interval === "month" ? { month: "short", year: "2-digit", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });
    } catch { return iso; }
  };
  const set = <K extends keyof GrowthFilter>(k: K, v: GrowthFilter[K]) => setF((o) => ({ ...o, [k]: v }));
  const newIn = buckets.reduce((a, b) => a + b.signups, 0);

  return (
    <section className="admin-growth">
      <div className="admin-filters">
        <label>{x.range}
          <select value={f.range} onChange={(e) => set("range", e.target.value as Range)}>
            <option value="30d">{x.range30}</option><option value="90d">{x.range90}</option>
            <option value="365d">{x.range365}</option><option value="all">{x.rangeAll}</option>
          </select>
        </label>
        <label>{x.interval}
          <select value={f.interval} onChange={(e) => set("interval", e.target.value as Interval)}>
            <option value="day">{x.day}</option><option value="week">{x.week}</option><option value="month">{x.month}</option>
          </select>
        </label>
        <label>{x.plan}
          <select value={f.plan} onChange={(e) => set("plan", e.target.value as GrowthFilter["plan"])}>
            <option value="all">{x.planAll}</option><option value="free">{x.planFree}</option><option value="plus">{x.planPlus}</option>
          </select>
        </label>
        <label>{x.provider}
          <select value={f.provider} onChange={(e) => set("provider", e.target.value)}>
            <option value="all">{x.providerAll}</option>
            {providers.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      </div>
      <p className="muted admin-growth-sum">{x.chartNew}: <strong>{fd(newIn)}</strong> · {x.chartTotal}: <strong>{fd(buckets.at(-1)?.total ?? 0)}</strong></p>
      <div className="admin-charts">
        <Chart title={x.chartTotal} kind="line" labels={labels} fmtLabel={fmt} empty={x.noData}
          series={[{ key: "total", label: x.chartTotal, color: "var(--blue)", values: buckets.map((b) => b.total) }]} />
        <Chart title={x.chartNew} kind="bars" labels={labels} fmtLabel={fmt} empty={x.noData}
          series={[{ key: "new", label: x.chartNew, color: "var(--green)", values: buckets.map((b) => b.signups) }]} />
        <Chart title={x.chartPlans} kind="stacked" labels={labels} fmtLabel={fmt} empty={x.noData}
          series={[
            { key: "free", label: x.planFree, color: "var(--blue)", values: buckets.map((b) => b.free) },
            { key: "plus", label: x.planPlus, color: "var(--gold)", values: buckets.map((b) => b.plus) },
          ]} />
        <Chart title={x.chartActive} kind="line" labels={labels} fmtLabel={fmt} empty={activity === null ? x.loading : x.noData}
          series={[{ key: "active", label: x.chartActive, color: "var(--orange)", values: active }]} />
      </div>
    </section>
  );
}
