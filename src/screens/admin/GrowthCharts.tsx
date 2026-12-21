// Learner growth on the admin page: total learners, new sign-ups, sign-ups by plan, and daily active learners,
// with range, step, plan and sign-in-method filters. Data: admin_users() and admin_activity().
import { useEffect, useMemo, useState } from "react";
import type { ExtraText } from "../../i18n/extra";
import { fd } from "../../lib/text";
import {
  activeByBucket, activityDays, adminActivity, growth, DEFAULT_GROWTH,
  type ActivityDay, type AdminUser, type GrowthFilter, type Interval, type Range,
} from "../../lib/adminUsers";
import Chart, { type Series } from "./Chart";
import { Seg, Pick } from "./controls";

type X = ExtraText["admin"];

export default function GrowthCharts({ rows, x, locale, providers }: { rows: AdminUser[]; x: X; locale: string; providers: string[] }) {
  const [f, setF] = useState<GrowthFilter>(DEFAULT_GROWTH);
  const [activity, setActivity] = useState<ActivityDay[] | null>(null);
  const days = activityDays(f, rows);

  useEffect(() => {
    let live = true;
    setActivity(null);
    void adminActivity(days).then((r) => { if (live) setActivity(r.ok ? r.data : []); });
    return () => { live = false; };
  }, [days]);

  const buckets = useMemo(() => growth(rows, f), [rows, f]);
  const labels = useMemo(() => buckets.map((b) => b.start), [buckets]);
  const fmt = useMemo(() => {
    const opts: Intl.DateTimeFormatOptions = f.interval === "month" ? { month: "short", year: "2-digit", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" };
    let df: Intl.DateTimeFormat | null = null;
    try { df = new Intl.DateTimeFormat(locale, opts); } catch { /* the ISO date below */ }
    return (iso: string) => (df ? df.format(new Date(`${iso}T00:00:00Z`)) : iso);
  }, [locale, f.interval]);

  const series = useMemo(() => {
    const by = new Map(activeByBucket(activity ?? [], f.interval).map((a) => [a.start, a.learners]));
    return {
      total: [{ key: "total", label: x.chartTotal, color: "var(--blue)", values: buckets.map((b) => b.total) }] as Series[],
      fresh: [{ key: "new", label: x.chartNew, color: "var(--green)", values: buckets.map((b) => b.signups) }] as Series[],
      plans: [
        { key: "free", label: x.planFree, color: "var(--blue)", values: buckets.map((b) => b.free) },
        { key: "plus", label: x.planPlus, color: "var(--gold)", values: buckets.map((b) => b.plus) },
      ] as Series[],
      active: [{ key: "active", label: x.chartActive, color: "var(--orange)", values: buckets.map((b) => by.get(b.start) ?? 0) }] as Series[],
    };
  }, [buckets, activity, f.interval, x]);

  const set = <K extends keyof GrowthFilter>(k: K, v: GrowthFilter[K]) => setF((o) => ({ ...o, [k]: v }));
  const newIn = buckets.reduce((a, b) => a + b.signups, 0);
  const total = buckets.at(-1)?.total ?? 0;

  return (
    <section className="adm-growth">
      <div className="adm-controls">
        <Seg label={x.range} value={f.range} onChange={(v) => set("range", v as Range)}
          options={[["30d", x.range30], ["90d", x.range90], ["365d", x.range365], ["all", x.rangeAll]]} />
        <Seg label={x.interval} value={f.interval} onChange={(v) => set("interval", v as Interval)}
          options={[["day", x.day], ["week", x.week], ["month", x.month]]} />
        <div className="adm-pick-row">
          <Pick label={x.plan} value={f.plan} onChange={(v) => set("plan", v as GrowthFilter["plan"])}
            options={[["all", x.planAll], ["free", x.planFree], ["plus", x.planPlus]]} />
          <Pick label={x.provider} value={f.provider} onChange={(v) => set("provider", v)}
            options={[["all", x.providerAll], ...providers.map((p) => [p, p] as [string, string])]} />
        </div>
      </div>
      <div className="adm-charts">
        <Chart title={x.chartTotal} headline={fd(total)} kind="line" labels={labels} fmtLabel={fmt} empty={x.noData} series={series.total} />
        <Chart title={x.chartNew} headline={`+${fd(newIn)}`} kind="bars" labels={labels} fmtLabel={fmt} empty={x.noData} series={series.fresh} />
        <Chart title={x.chartPlans} kind="stacked" labels={labels} fmtLabel={fmt} empty={x.noData} series={series.plans} />
        <Chart title={x.chartActive} kind="line" labels={labels} fmtLabel={fmt} empty={activity === null ? x.loading : x.noData} series={series.active} />
      </div>
    </section>
  );
}
