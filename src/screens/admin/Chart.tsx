// A small dependency-free SVG chart for the admin page: a line, bars, or stacked bars over time buckets.
// Time runs left to right (oldest first) in every language, as charts usually read. The drawing is as wide as its card
// (one SVG unit = one CSS pixel), so labels keep their size on a phone and the chart never pushes the page wider.
import { useEffect, useRef, useState } from "react";
import { fd } from "../../lib/text";

export interface Series { key: string; label: string; color: string; values: number[] }
interface Props {
  title: string; kind: "line" | "bars" | "stacked"; labels: string[]; series: Series[];
  empty: string; fmtLabel?: (s: string) => string;
}

const MAX_W = 640, MIN_W = 260, PAD = { l: 40, r: 10, t: 12, b: 28 };
/** The drawing's width for a card `w` CSS pixels wide (inside its padding), and a height that suits it. */
export const chartSize = (w: number) => {
  const W = Math.round(Math.min(MAX_W, Math.max(MIN_W, w || MAX_W)));
  return { W, H: W < 420 ? 180 : 220 };
};

/** A "nice" ceiling for the y axis (1, 2, 5 × 10^n) and four even ticks. */
export function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v)), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

export default function Chart({ title, kind, labels, series, empty, fmtLabel = (s) => s }: Props) {
  const box = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(MAX_W);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { W, H } = chartSize(width);
  const n = labels.length;
  const totals = labels.map((_, i) => kind === "stacked" ? series.reduce((a, s) => a + (s.values[i] ?? 0), 0) : Math.max(0, ...series.map((s) => s.values[i] ?? 0)));
  const top = niceMax(Math.max(0, ...totals));
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (n <= 1 ? iw / 2 : (i * iw) / (n - 1));
  const bw = Math.max(2, Math.min(28, (iw / Math.max(1, n)) * 0.7));
  const bx = (i: number) => PAD.l + ((i + 0.5) * iw) / Math.max(1, n) - bw / 2;
  const y = (v: number) => PAD.t + ih - (v / top) * ih;
  const ticks = [0, 1, 2, 3, 4].map((k) => (top * k) / 4);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 72))));
  const has = totals.some((v) => v > 0);

  return (
    <figure className="card admin-chart" ref={box}>
      <figcaption>
        <strong>{title}</strong>
        {series.length > 1 && <span className="admin-legend">{series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}</span>}
      </figcaption>
      {!n || !has ? <p className="muted admin-empty">{empty}</p> : (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} style={{ direction: "ltr" }}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
              <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end">{fd(Math.round(t))}</text>
            </g>
          ))}
          {labels.map((l, i) => i % every === 0 && (
            <text key={l} x={kind === "line" ? x(i) : bx(i) + bw / 2} y={H - 8} textAnchor="middle">{fmtLabel(l)}</text>
          ))}
          {kind === "line" && series.map((s) => (
            <g key={s.key}>
              <path d={`M${s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("L")}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={s.color} opacity=".12" />
              <polyline points={s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
              {n <= 40 && s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="3" fill={s.color}><title>{`${fmtLabel(labels[i])}: ${fd(v)}`}</title></circle>)}
            </g>
          ))}
          {kind !== "line" && labels.map((l, i) => {
            let base = 0;
            return (
              <g key={l}>
                {(kind === "bars" ? series.slice(0, 1) : series).map((s) => {
                  const v = s.values[i] ?? 0, y0 = y(base), y1 = y(base + v);
                  base += v;
                  return v > 0 ? <rect key={s.key} x={bx(i)} y={y1} width={bw} height={Math.max(0, y0 - y1)} rx="2" fill={s.color}><title>{`${fmtLabel(l)} · ${s.label}: ${fd(v)}`}</title></rect> : null;
                })}
              </g>
            );
          })}
        </svg>
      )}
    </figure>
  );
}
