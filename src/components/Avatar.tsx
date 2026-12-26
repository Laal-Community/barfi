import { useEffect, useId, useRef, type ReactElement, type ReactNode } from "react";
import { register } from "../mascot/engine";

// The learner's own character, drawn as SVG so it costs nothing to download and works offline.
// It is live like the rest of the cast (src/mascot): it breathes, blinks, sways its scarf and glances toward taps,
// paused while offscreen, and only breathes slowly and blinks with prefers-reduced-motion.
export interface AvatarConfig {
  skin: number; hair: number; hairColor: number; head: number; headColor: number;
  eyes: number; mouth: number; glasses: number; shirt: number; bg: number;
  /** Shop accessory: 0 none, 1 headphones, 2 flower, 3 bow tie, 4 medal. */
  acc?: number;
  /** Free jewellery, worn together with a shop accessory: see JEWEL_COUNT. */
  jewel?: number;
  /** The learner's own background colour (#rrggbb); wins over bg when set. */
  bgHex?: string;
  /** A pattern drawn over the background colour: 0 plain, 1 dots, 2 stripes, 3 stars, 4 mountains, 5 sunburst, 6 hearts. */
  bgArt?: number;
}

/** A custom colour is only ever a plain #rrggbb (it comes from other learners' profiles too). */
export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

export const PALETTE = {
  skin: ["#f6d7bd", "#eec09a", "#d9a07a", "#b97b56", "#8a5a3c"],
  hairColor: ["#1f1a17", "#4a3021", "#7b4a2a", "#b8834f"],
  headColor: ["#2f9c95", "#3b78c2", "#c2414b", "#7a4fb3", "#e0a526", "#ffffff"],
  shirt: ["#3b78c2", "#2f9c95", "#c2414b", "#7a4fb3", "#e0a526", "#45536a"],
  bg: ["#dbe8f7", "#d6f0ee", "#fbe3e4", "#ece3f7", "#fbf0d5", "#e6e9ef",
    "#cde7c6", "#ffd9b8", "#ffc9de", "#bfe6ff", "#fff3a8", "#c9c3f2", "#2f3b55", "#14605c", "#7a2333", "#1f1a17"],
};
export const COUNTS = { hair: 5, head: 4, eyes: 8, mouth: 8, glasses: 8, jewel: 8, bgArt: 7 };

export const DEFAULT_AVATAR: AvatarConfig = { skin: 1, hair: 1, hairColor: 0, head: 0, headColor: 0, eyes: 0, mouth: 0, glasses: 0, shirt: 0, bg: 0 };

export function randomAvatar(): AvatarConfig {
  const r = (n: number) => Math.floor(Math.random() * n);
  return {
    skin: r(PALETTE.skin.length), hair: r(COUNTS.hair), hairColor: r(PALETTE.hairColor.length),
    head: r(COUNTS.head), headColor: r(PALETTE.headColor.length), eyes: r(COUNTS.eyes),
    mouth: r(COUNTS.mouth), glasses: r(3) === 0 ? 1 + r(COUNTS.glasses - 1) : 0, shirt: r(PALETTE.shirt.length), bg: r(PALETTE.bg.length),
    jewel: r(3) === 0 ? 1 + r(COUNTS.jewel - 1) : 0, bgArt: r(3) === 0 ? 1 + r(COUNTS.bgArt - 1) : 0,
  };
}

/** Mix a #rrggbb colour toward black (amt > 0) or white (amt < 0): the shading tones of the soft 3D look. */
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16), t = amt < 0 ? 255 : 0, p = Math.abs(amt);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (t - v) * p));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

// Drawn in the friendly, chunky style of Duolingo's avatars with a soft 3D finish: a big round head lit from the
// top left, large glossy eyes, a button nose, rounded hair with a shine band, and shoulders with a shaded shirt.
export function Avatar({ a = DEFAULT_AVATAR, size = 72, className = "" }: { a?: AvatarConfig; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const skin = PALETTE.skin[a.skin] ?? PALETTE.skin[1];
  const hair = PALETTE.hairColor[a.hairColor] ?? PALETTE.hairColor[0];
  const hat = PALETTE.headColor[a.headColor] ?? PALETTE.headColor[0];
  const shirt = PALETTE.shirt[a.shirt] ?? PALETTE.shirt[0];
  const bg = isHex(a.bgHex) ? a.bgHex : PALETTE.bg[a.bg] ?? PALETTE.bg[0];
  // Patterns are drawn light on dark backgrounds and dark on light ones, so they always show.
  const n = parseInt(bg.slice(1), 16), dark = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 128;
  const ink = dark ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.09)";
  const scarf = a.head === 1;
  const skinD = shade(skin, .16), skinL = shade(skin, -.35), hairL = shade(hair, -.3), hatD = shade(hat, .18), hatL = shade(hat, -.35);
  const u = (n: string) => `url(#${id}${n})`;
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => (ref.current ? register(ref.current) : undefined), []);
  const eye = (cx: number) => (
    <g key={cx}>
      <ellipse cx={cx} cy="57" rx="7.2" ry="8.2" fill="#fff" />
      <ellipse cx={cx} cy="57" rx="7.2" ry="8.2" fill="none" stroke={skinD} strokeWidth="1.2" opacity=".6" />
    </g>
  );
  return (
    <svg ref={ref} data-eye-y="0.47" className={`avatar lv-avatar ${className}`} width={size} height={size} viewBox="0 0 120 120" role="img" aria-hidden="true">
      <defs>
        <clipPath id={`${id}c`}><circle cx="60" cy="60" r="60" /></clipPath>
        <radialGradient id={`${id}bg`} cx="50%" cy="30%" r="75%"><stop offset="0" stopColor={shade(bg, -.45)} /><stop offset="1" stopColor={bg} /></radialGradient>
        <radialGradient id={`${id}face`} cx="40%" cy="34%" r="72%"><stop offset="0" stopColor={skinL} /><stop offset=".55" stopColor={skin} /><stop offset="1" stopColor={skinD} /></radialGradient>
        <linearGradient id={`${id}shirt`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={shade(shirt, -.22)} /><stop offset="1" stopColor={shade(shirt, .18)} /></linearGradient>
        <linearGradient id={`${id}hair`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={hairL} /><stop offset=".5" stopColor={hair} /><stop offset="1" stopColor={shade(hair, .15)} /></linearGradient>
        <linearGradient id={`${id}hat`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={hatL} /><stop offset=".6" stopColor={hat} /><stop offset="1" stopColor={hatD} /></linearGradient>
      </defs>
      <g clipPath={u("c")}>
        <rect width="120" height="120" fill={u("bg")} />
        {bgArtOf(a.bgArt ?? 0, ink)}
        <g className="lv-breathe">
        {/* hair or scarf behind the head */}
        {scarf && <path className="lv-sway" d="M24 60 C22 14 98 14 96 60 L102 112 C82 122 38 122 18 112 Z" fill={u("hat")} />}
        {!scarf && a.hair === 2 && <path d="M29 56 C26 20 94 20 91 56 L94 100 C80 107 40 107 26 100 Z" fill={u("hair")} />}
        {!scarf && a.hair === 4 && a.head !== 2 && a.head !== 3 && <><circle cx="60" cy="17" r="13" fill={u("hair")} /><ellipse cx="56" cy="12" rx="5" ry="3" fill="#fff" opacity=".22" /></>}
        {/* shoulders, shirt and neck */}
        <path d="M12 124 C13 98 34 87 60 87 C86 87 107 98 108 124 Z" fill={u("shirt")} />
        <path d="M46 88 C50 97 70 97 74 88" fill={shade(shirt, .25)} />
        <rect x="50" y="70" width="20" height="22" rx="8" fill={skin} />
        <path d="M50 76 C54 82 66 82 70 76 L70 72 L50 72 Z" fill={skinD} opacity=".55" />
        <path d="M44 90 C49 99 71 99 76 90" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="2.6" strokeLinecap="round" />
        {scarf && <path d="M30 74 C40 94 80 94 90 74 L98 102 C80 112 40 112 22 102 Z" fill={u("hat")} />}
        <g className="lv-look">
        {/* ears and head */}
        {!scarf && <><circle cx="31" cy="59" r="7" fill={skin} /><circle cx="31.5" cy="59.5" r="3.6" fill={skinD} opacity=".6" />
          <circle cx="89" cy="59" r="7" fill={skin} /><circle cx="88.5" cy="59.5" r="3.6" fill={skinD} opacity=".6" /></>}
        <ellipse cx="60" cy="55" rx="29" ry="30" fill={u("face")} />
        {/* front hair, each with a soft shine band */}
        {!scarf && a.hair === 1 && <><path d="M29 57 C22 14 98 14 91 57 C88 45 80 40 72 42 C66 36 56 35 50 40 C42 40 33 45 29 57 Z" fill={u("hair")} /><path d="M41 27 C52 20 68 20 79 27" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" strokeLinecap="round" /></>}
        {!scarf && a.hair === 2 && <><path d="M29 62 C23 15 97 15 91 62 C88 47 80 42 70 40 C64 44 52 44 46 40 C38 43 32 49 29 62 Z" fill={u("hair")} /><path d="M41 26 C52 19 68 19 79 26" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" strokeLinecap="round" /></>}
        {!scarf && a.hair === 3 && <g fill={u("hair")}>{[[35, 45], [43, 34], [54, 28], [66, 28], [77, 34], [85, 45], [32, 55], [88, 55]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="10" />)}<g fill="#fff" opacity=".2">{[[52, 24], [64, 24]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="4" ry="2.4" />)}</g></g>}
        {!scarf && a.hair === 4 && <><path d="M29 55 C24 16 96 16 91 55 C80 38 40 38 29 55 Z" fill={u("hair")} /><path d="M42 28 C53 21 67 21 78 28" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" strokeLinecap="round" /></>}
        {scarf && <><path d="M30 54 C31 22 89 22 90 54 C80 37 40 37 30 54 Z" fill={u("hat")} /><path d="M31 53 C42 42 78 42 89 53" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="2" strokeDasharray="3 4" /></>}
        {/* headwear */}
        {a.head === 2 && <g><rect x="28" y="19" width="64" height="18" rx="9" fill={u("hat")} /><ellipse cx="60" cy="22" rx="28" ry="5.5" fill="#fff" opacity=".3" /><path d="M28 31 C44 37 76 37 92 31" stroke="rgba(0,0,0,.18)" strokeWidth="2" fill="none" /></g>}
        {a.head === 3 && <g><path d="M30 44 C30 13 90 13 90 44 Z" fill={u("hat")} /><path d="M58 41 L104 45 C104 51 58 51 58 46 Z" fill={hatD} /><circle cx="60" cy="16" r="3.4" fill="rgba(255,255,255,.6)" /><path d="M40 24 C50 18 66 18 76 22" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="3" strokeLinecap="round" /></g>}
        {/* face: cheeks, big glossy eyes, button nose */}
        <ellipse cx="42" cy="68" rx="6" ry="4" fill="#ff8a8a" opacity=".32" /><ellipse cx="78" cy="68" rx="6" ry="4" fill="#ff8a8a" opacity=".32" />
        {eyesOf(a.eyes ?? 0, skin, skinD, eye)}
        <path d="M42 46.5 Q49 43 55 46 M65 46 Q71 43 78 46.5" fill="none" stroke={scarf ? "#3b2a20" : hair} strokeWidth="2.8" strokeLinecap="round" />
        <ellipse cx="60" cy="66" rx="3.6" ry="2.7" fill={skinD} /><ellipse cx="59" cy="65.2" rx="1.3" ry=".8" fill="#fff" opacity=".45" />
        {mouthOf(a.mouth ?? 0)}
        {glassesOf(a.glasses ?? 0)}
        {jewelOf(a.jewel ?? 0, scarf)}
        {/* shop accessories */}
        {a.acc === 1 && <g><path d="M27 58 C27 18 93 18 93 58" fill="none" stroke="#2d3a4f" strokeWidth="5" strokeLinecap="round" /><rect x="21" y="50" width="13" height="19" rx="5.5" fill="#c2414b" /><rect x="86" y="50" width="13" height="19" rx="5.5" fill="#c2414b" /></g>}
        {a.acc === 2 && <g transform="translate(84 33)">{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="0" cy="-6" rx="4.2" ry="6" fill="#ffd34d" transform={`rotate(${r})`} />)}<circle r="3.6" fill="#e0782a" /></g>}
        {a.acc === 3 && <g transform="translate(60 92)"><path d="M0 0 L-12 -7 L-12 7 Z M0 0 L12 -7 L12 7 Z" fill="#c2414b" /><circle r="3.2" fill="#9e2f38" /></g>}
        {a.acc === 4 && <g><path d="M53 89 L60 103 L67 89" fill="none" stroke="#3b78c2" strokeWidth="4" /><circle cx="60" cy="107" r="7.5" fill="#e0a526" stroke="#b88116" strokeWidth="2" /><path d="M60 103.5 l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" fill="#fff4cc" /></g>}
        </g></g>
      </g>
    </svg>
  );
}

const PUPIL = "#2b2622";
type EyeFn = (cx: number) => ReactElement;

/** An open eye's pupil with its two glints; it follows taps (lv-pupil). */
const pupil = (cx: number, cy = 58.2, r = 4.8) => (
  <g key={`p${cx}`} className="lv-pupil"><circle cx={cx + .6} cy={cy} r={r} fill={PUPIL} /><circle cx={cx + 2.4} cy={cy - 2.2} r={r * .38} fill="#fff" /><circle cx={cx - 1} cy={cy + 2.2} r=".9" fill="#fff" opacity=".8" /></g>
);
/** The eyelid that closes for a blink (lv-lid), in the skin colour. */
const lid = (cx: number, skin: string, w = 14.8, h = 16.8, y = 48.6) => <rect key={`l${cx}`} className="lv-lid" x={cx - w / 2} y={y} width={w} height={h} rx={Math.min(w, h) / 2} fill={skin} />;
const arc = (cx: number) => <path key={`a${cx}`} d={`M${cx - 5.5} 58.5 Q${cx} 52.5 ${cx + 5.5} 58.5`} fill="none" stroke={PUPIL} strokeWidth="3.2" strokeLinecap="round" />;

/** 0 round, 1 happy, 2 almond, 3 sleepy, 4 wink, 5 sparkly, 6 lashes, 7 small. */
function eyesOf(t: number, skin: string, skinD: string, eye: EyeFn) {
  const both = (f: (cx: number) => ReactNode) => <>{f(49)}{f(71)}</>;
  switch (t) {
    case 1: return both(arc);
    case 2: return both((cx) => <g key={cx}>
      <path d={`M${cx - 8.5} 58 Q${cx - 1} 49 ${cx + 8.5} 55.5 Q${cx + 1} 63.5 ${cx - 8.5} 58 Z`} fill="#fff" stroke={skinD} strokeWidth="1.2" strokeOpacity=".6" />
      {pupil(cx - .6, 57.4, 4)}
      <path d={`M${cx - 9} 58 Q${cx - 1} 48.5 ${cx + 9} 55`} fill="none" stroke={PUPIL} strokeWidth="1.8" strokeLinecap="round" />
      {lid(cx, skin, 18, 14, 49.5)}</g>);
    case 3: return both((cx) => <g key={cx}>{eye(cx)}{pupil(cx, 59.6, 4.4)}
      <path d={`M${cx - 7.6} 57 A7.6 8.6 0 0 1 ${cx + 7.6} 57 Z`} fill={skin} /><path d={`M${cx - 7.6} 57 H${cx + 7.6}`} stroke={PUPIL} strokeWidth="2" strokeLinecap="round" />
      {lid(cx, skin)}</g>);
    case 4: return <>{eye(49)}{pupil(49)}{lid(49, skin)}{arc(71)}</>;
    case 5: return both((cx) => <g key={cx}><ellipse cx={cx} cy="57" rx="8" ry="9" fill="#fff" />
      <g className="lv-pupil"><circle cx={cx + .4} cy="57.6" r="6.2" fill="#3a2a5a" /><circle cx={cx + .4} cy="57.6" r="3.4" fill={PUPIL} />
        <circle cx={cx + 2.8} cy="54.4" r="2.4" fill="#fff" /><circle cx={cx - 2.2} cy="60.4" r="1.3" fill="#fff" /><path d={`M${cx + 3.4} 59.4 l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z`} fill="#fff" /></g>
      {lid(cx, skin, 16.2, 18.4, 47.8)}</g>);
    case 6: return both((cx) => { const o = cx < 60 ? -1 : 1; return <g key={cx}>{eye(cx)}{pupil(cx)}
      <path d={`M${cx - 7.4} 54 Q${cx} 47 ${cx + 7.4} 54`} fill="none" stroke={PUPIL} strokeWidth="2.2" strokeLinecap="round" />
      <path d={`M${cx + o * 6.4} 51.6 l${o * 3.2} -2.6 M${cx + o * 7.6} 54.4 l${o * 3.6} -1.2`} stroke={PUPIL} strokeWidth="1.8" strokeLinecap="round" />
      {lid(cx, skin)}</g>; });
    case 7: return both((cx) => <g key={cx}><g className="lv-pupil"><ellipse cx={cx} cy="58" rx="3" ry="3.8" fill={PUPIL} /><circle cx={cx + 1} cy="56.6" r="1" fill="#fff" /></g>
      {lid(cx, skin, 7.6, 9, 53.4)}</g>);
    default: return both((cx) => <g key={cx}>{eye(cx)}{pupil(cx)}{lid(cx, skin)}</g>);
  }
}

/** 0 smile, 1 big laugh, 2 small smile, 3 toothy grin, 4 smirk, 5 tongue out, 6 surprised, 7 shy. */
function mouthOf(t: number) {
  const line = { fill: "none", stroke: "#7a3b35", strokeWidth: 3, strokeLinecap: "round" as const };
  switch (t) {
    case 1: return <g><path d="M50.5 70.5 Q60 84 69.5 70.5 Z" fill="#7a2e2e" stroke="#7a3b35" strokeWidth="2.2" strokeLinejoin="round" /><path d="M52.5 71.5 H67.5 L66.5 73.5 H53.5 Z" fill="#fff" /><ellipse cx="60" cy="78.4" rx="4.2" ry="2" fill="#f07c7c" /></g>;
    case 2: return <path d="M55.5 72.5 Q60 75.5 64.5 72.5" {...line} strokeWidth={2.6} />;
    case 3: return <g><path d="M49 71 Q60 81 71 71 Z" fill="#fff" stroke="#7a3b35" strokeWidth="2.4" strokeLinejoin="round" /><path d="M51 72.6 Q60 75 69 72.6" fill="none" stroke="#d8cfc8" strokeWidth="1" /><path d="M55 72 V75.6 M60 72.4 V76.6 M65 72 V75.6" stroke="#d8cfc8" strokeWidth="1" /></g>;
    case 4: return <path d="M52 73.5 Q61 76 68.5 70" {...line} />;
    case 5: return <g><path d="M52 72 Q60 78.5 68 72" {...line} /><path d="M56.5 74.6 Q56.5 82 60.5 82 Q64.5 82 64.5 74.6 Z" fill="#f07c7c" stroke="#7a3b35" strokeWidth="1.6" /><path d="M60.5 76 V80" stroke="#c95a5a" strokeWidth="1" strokeLinecap="round" /></g>;
    case 6: return <g><ellipse cx="60" cy="74.5" rx="4.2" ry="5" fill="#7a2e2e" stroke="#7a3b35" strokeWidth="2" /><ellipse cx="60" cy="76.6" rx="2.4" ry="1.4" fill="#f07c7c" /></g>;
    case 7: return <path d="M52.5 73 q2.5 -2.4 5 0 t5 0 t5 0" {...line} strokeWidth={2.4} />;
    default: return <path d="M52 72 Q60 78.5 68 72" {...line} />;
  }
}

/** 0 none, 1 round, 2 square, 3 aviator sunglasses, 4 cat-eye, 5 round sunglasses, 6 half-rim, 7 heart sunglasses. */
function glassesOf(t: number) {
  const frame = { fill: "rgba(255,255,255,.16)", stroke: "#2d3a4f", strokeWidth: 2.6 };
  const tint = "#24304a";
  const shine = (x: number) => <path d={`M${x - 5} 52 l4 -3`} stroke="#fff" strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round" />;
  const sun = null;
  switch (t) {
    case 1: return <g {...frame}><circle cx="49" cy="57" r="10" /><circle cx="71" cy="57" r="10" /><path d="M59 56 H61" /></g>;
    case 2: return <g {...frame} strokeWidth={3}><rect x="38" y="49.5" width="21" height="15" rx="3" /><rect x="61" y="49.5" width="21" height="15" rx="3" /><path d="M59 55 H61 M38 54 L31 52 M82 54 L89 52" /></g>;
    case 3: return <g>{sun}<g fill={tint} stroke="#b88116" strokeWidth="1.8"><path d="M38 51 H58 Q59 63 50.5 65 Q40 66 38 51 Z" /><path d="M62 51 H82 Q80 66 69.5 65 Q61 63 62 51 Z" /></g><path d="M58 51.5 Q60 49.5 62 51.5 M38 51 L31 50 M82 51 L89 50" fill="none" stroke="#b88116" strokeWidth="1.8" />{shine(46)}{shine(68)}</g>;
    case 4: return <g {...frame} fill="rgba(255,255,255,.12)" stroke="#7a2333" strokeWidth={2.8}><path d="M36 50 Q47 49 58 52 Q58 64 48 64 Q39 64 36 50 Z" /><path d="M84 50 Q73 49 62 52 Q62 64 72 64 Q81 64 84 50 Z" /><path d="M58 54 H62" /></g>;
    case 5: return <g>{sun}<g fill={tint} stroke="#2d3a4f" strokeWidth="2.4"><circle cx="49" cy="57" r="9.5" /><circle cx="71" cy="57" r="9.5" /></g><path d="M58.5 56 H61.5" stroke="#2d3a4f" strokeWidth="2.4" />{shine(47)}{shine(69)}</g>;
    case 6: return <g fill="none" stroke="#2d3a4f" strokeWidth="3" strokeLinecap="round"><path d="M38.5 53 Q48.5 49.5 58.5 53 M61.5 53 Q71.5 49.5 81.5 53 M58.5 54 H61.5" /><path d="M39 54 Q40 64 48.5 64 Q57 64 58 54 M62 54 Q63 64 71.5 64 Q80 64 81 54" strokeWidth="1" strokeOpacity=".5" /></g>;
    case 7: return <g><g fill="#e23a5a" fillOpacity=".85" stroke="#9e1f3a" strokeWidth="1.8"><path d="M49 66 C40 60 37 54 40.5 50.5 C43.5 47.5 47.5 49 49 52 C50.5 49 54.5 47.5 57.5 50.5 C61 54 58 60 49 66 Z" /><path d="M71 66 C62 60 59 54 62.5 50.5 C65.5 47.5 69.5 49 71 52 C72.5 49 76.5 47.5 79.5 50.5 C83 54 80 60 71 66 Z" /></g><path d="M57.5 53 H62.5" stroke="#9e1f3a" strokeWidth="1.8" />{shine(46)}{shine(68)}</g>;
    default: return null;
  }
}

/** 0 none, 1 gold necklace, 2 stud earrings, 3 hoop earrings, 4 pearls, 5 nose stud, 6 forehead tikka, 7 necklace and earrings. */
function jewelOf(t: number, scarf: boolean) {
  const gold = "#e0a526", goldD = "#b88116";
  // Earrings hang from the ears, which a chador covers; then they sit at its edge instead.
  const ex = scarf ? [33, 87] : [31, 89], ey = scarf ? 72 : 66;
  const studs = <g>{ex.map((x) => <g key={x}><circle cx={x} cy={ey} r="3" fill={gold} stroke={goldD} strokeWidth="1" /><circle cx={x - .9} cy={ey - .9} r=".9" fill="#fff" /></g>)}</g>;
  const necklace = <g><path d="M46 91 Q60 101 74 91" fill="none" stroke={gold} strokeWidth="2" /><path d="M60 97 l4 4.5 -4 5 -4 -5 z" fill="#c2414b" stroke={goldD} strokeWidth="1.2" /><circle cx="58.8" cy="100.4" r=".9" fill="#fff" opacity=".8" /></g>;
  switch (t) {
    case 1: return necklace;
    case 2: return studs;
    case 3: return <g fill="none" stroke={gold} strokeWidth="2.2">{ex.map((x) => <circle key={x} cx={x} cy={ey + 4.5} r="5" />)}</g>;
    case 4: return <g>{[[46, 91], [49.5, 94.4], [53.6, 96.8], [58, 97.9], [62, 97.9], [66.4, 96.8], [70.5, 94.4], [74, 91]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="2.5" fill="#f7f3ea" stroke="#d8cfbe" strokeWidth=".8" /><circle cx={x - .7} cy={y - .7} r=".7" fill="#fff" /></g>)}</g>;
    case 5: return <g><circle cx="64" cy="66.5" r="1.6" fill={gold} stroke={goldD} strokeWidth=".6" /><circle cx="63.5" cy="66" r=".5" fill="#fff" /></g>;
    case 6: return <g><path d="M60 26 V36" stroke={gold} strokeWidth="1.4" strokeDasharray="1.6 1.2" /><path d="M60 35.5 l3.4 3.6 -3.4 4.2 -3.4 -4.2 z" fill="#c2414b" stroke={goldD} strokeWidth="1.2" /><circle cx="60" cy="44.6" r="1.4" fill={gold} /></g>;
    case 7: return <>{necklace}{studs}</>;
    default: return null;
  }
}

/** Patterns over the background colour, in ink that suits it. */
function bgArtOf(t: number, ink: string) {
  const grid = (step: number, f: (x: number, y: number, i: number) => ReactNode) => {
    const out: ReactNode[] = [];
    for (let y = step / 2, r = 0; y < 120; y += step, r++) for (let x = (r % 2 ? step : step / 2); x < 124; x += step) out.push(f(x, y, out.length));
    return out;
  };
  const star = (x: number, y: number, s: number) => `M${x} ${y - s} L${x + s * .3} ${y - s * .3} L${x + s} ${y} L${x + s * .3} ${y + s * .3} L${x} ${y + s} L${x - s * .3} ${y + s * .3} L${x - s} ${y} L${x - s * .3} ${y - s * .3} Z`;
  switch (t) {
    case 1: return <g fill={ink}>{grid(16, (x, y, i) => <circle key={i} cx={x} cy={y} r="2.4" />)}</g>;
    case 2: return <g stroke={ink} strokeWidth="7">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 20 - 60} 0 L${i * 20 + 60} 120`} />)}</g>;
    case 3: return <g fill={ink}>{[[18, 20, 6], [96, 16, 4], [104, 52, 6], [14, 62, 4], [28, 98, 5], [92, 98, 4], [70, 12, 3], [48, 10, 2.5]].map(([x, y, s], i) => <path key={i} d={star(x, y, s)} />)}</g>;
    case 4: return <g fill={ink}><path d="M0 120 V78 L22 54 L36 70 L58 40 L78 68 L92 52 L120 82 V120 Z" /><path d="M52 47 L58 40 L64 48 L60 46 L57 49 Z" fill="rgba(255,255,255,.5)" /></g>;
    case 5: return <g fill={ink}>{Array.from({ length: 12 }, (_, i) => <path key={i} d="M60 60 L54 -40 L66 -40 Z" transform={`rotate(${i * 30} 60 60)`} />)}</g>;
    case 6: return <g fill={ink}>{grid(22, (x, y, i) => <path key={i} d={`M${x} ${y + 4} C${x - 6} ${y} ${x - 5} ${y - 4.5} ${x - 2.5} ${y - 4.5} C${x - 1} ${y - 4.5} ${x} ${y - 3} ${x} ${y - 2.5} C${x} ${y - 3} ${x + 1} ${y - 4.5} ${x + 2.5} ${y - 4.5} C${x + 5} ${y - 4.5} ${x + 6} ${y} ${x} ${y + 4} Z`} />)}</g>;
    default: return null;
  }
}
