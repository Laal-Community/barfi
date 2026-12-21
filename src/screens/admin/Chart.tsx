// A small dependency-free SVG chart for the admin page: a line, bars, or stacked bars over time buckets. It draws at
// the card's real pixel width (so text stays 11px on a phone), thins its date labels to what fits, and shows the
// value under a finger or the pointer. Time runs left to right (oldest first) in every language, as charts usually read.
import { memo, useState } from "react";
import { fd } from "../../lib/text";
import { useWidth } from "./useWidth";

export interface Series { key: string; label: string; color: string; values: number[] }
interface Props {
  title: string; kind: "line" | "bars" | "stacked"; labels: string[]; series: Series[];
  empty: string; fmtLabel?: (s: string) => string;
  /** The headline number shown beside the title (e.g. the latest total). */
  headline?: string;
}

const PAD = { t: 10, b: 24, r: 8 };
const MAX_W = 640, MIN_W = 260;
/** The drawing's width for a card `w` CSS pixels wide (inside its padding), and a height that suits it. */
export const chartSize = (w: number) => {
  const W = Math.round(Math.min(MAX_W, Math.max(MIN_W, w || MAX_W)));
  return { W, H: W < 420 ? 180 : 220 };
};

/** A "nice" ceiling for the y axis (1, 2, 5 × 10^n). */
export function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v)), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}
/** Gridlines at whole numbers only: quarters when the ceiling divides by 4, else halves. */
export const ticksFor = (top: number) => (top % 4 === 0 ? [0, 1, 2, 3, 4].map((k) => (top * k) / 4) : [0, top / 2, top]);

function Chart({ title, kind, labels, series, empty, fmtLabel = (s) => s, headline }: Props) {
  const [box, boxW] = useWidth<HTMLDivElement>(MAX_W);
  const { W, H } = chartSize(boxW);
  const [hover, setHover] = useState<number | null>(null);
  const n = labels.length;
  const totals = labels.map((_, i) => kind === "stacked" ? series.reduce((a, s) => a + (s.values[i] ?? 0), 0) : Math.max(0, ...series.map((s) => s.values[i] ?? 0)));
  const top = niceMax(Math.max(0, ...totals));
  const L = Math.max(26, String(fd(top)).length * 7 + 10);
  const iw = Math.max(10, W - L - PAD.r), ih = H - PAD.t - PAD.b;
  const slot = iw / Math.max(1, n);
  const x = (i: number) => (kind === "line" ? L + (n <= 1 ? iw / 2 : (i * iw) / (n - 1)) : L + (i + 0.5) * slot);
  const bw = Math.max(1.5, Math.min(22, slot * 0.68));
  const y = (v: number) => PAD.t + ih - (v / top) * ih;
  const ticks = ticksFor(top);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 62))));
  const has = totals.some((v) => v > 0);
  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    const i = kind === "line" ? Math.round(((px - L) / Math.max(1, iw)) * (n - 1)) : Math.floor((px - L) / slot);
    setHover(i >= 0 && i < n ? i : null);
  };
  const shown = hover ?? (n ? n - 1 : null);

  return (
    <figure className="adm-chart">
      <figcaption>
        <span className="adm-chart-title">{title}</span>
        {headline && <strong>{headline}</strong>}
      </figcaption>
      <div ref={box} className="adm-chart-box">
        {!n || !has ? <p className="adm-empty">{empty}</p> : (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} style={{ direction: "ltr", touchAction: "pan-y" }}
            onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)} onPointerLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
                <text x={L - 6} y={y(t) + 4} textAnchor="end">{fd(Math.round(t))}</text>
              </g>
            ))}
            {labels.map((l, i) => (i % every === 0 || i === n - 1) && (n - 1 - i >= every || i === n - 1) && (
              <text key={l} x={Math.min(W - PAD.r - 14, Math.max(L + 14, x(i)))} y={H - 7} textAnchor="middle">{fmtLabel(l)}</text>
            ))}
            {kind === "line" && series.map((s) => {
              const pts = s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
              return (
                <g key={s.key}>
                  <path d={`M${pts.join("L")}L${x(n - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`} fill={s.color} opacity=".12" />
                  <polyline points={pts.join(" ")} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
                </g>
              );
            })}
            {kind !== "line" && labels.map((l, i) => {
              let base = 0;
              return (
                <g key={l} opacity={hover === null || hover === i ? 1 : 0.55}>
                  {(kind === "bars" ? series.slice(0, 1) : series).map((s) => {
                    const v = s.values[i] ?? 0, y0 = y(base), y1 = y(base + v);
                    base += v;
                    return v > 0 ? <rect key={s.key} x={x(i) - bw / 2} y={y1} width={bw} height={Math.max(0, y0 - y1)} rx={Math.min(3, bw / 3)} fill={s.color} /> : null;
                  })}
                </g>
              );
            })}
            {shown !== null && kind === "line" && <line x1={x(shown)} x2={x(shown)} y1={PAD.t} y2={PAD.t + ih} className="cursor" />}
            {shown !== null && kind === "line" && series.map((s) => <circle key={s.key} cx={x(shown)} cy={y(s.values[shown] ?? 0)} r="4" fill={s.color} stroke="var(--card)" strokeWidth="2" />)}
          </svg>
        )}
      </div>
      {n > 0 && has && shown !== null && (
        <div className="adm-chart-read" aria-live="polite">
          <span>{fmtLabel(labels[shown])}</span>
          {series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{series.length > 1 ? `${s.label}: ` : ""}<b>{fd(s.values[shown] ?? 0)}</b></span>)}
        </div>
      )}
    </figure>
  );
}

export default memo(Chart);
