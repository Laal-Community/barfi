import { useEffect, useId, useRef } from "react";
import { register } from "../mascot/engine";

// The learner's own character, drawn as SVG so it costs nothing to download and works offline.
// It is live like the rest of the cast (src/mascot): it breathes, blinks, sways its scarf and glances toward taps,
// paused while offscreen, and only breathes slowly and blinks with prefers-reduced-motion.
export interface AvatarConfig {
  skin: number; hair: number; hairColor: number; head: number; headColor: number;
  eyes: number; mouth: number; glasses: number; shirt: number; bg: number;
  /** Shop accessory: 0 none, 1 headphones, 2 flower, 3 bow tie, 4 medal. */
  acc?: number;
}

export const PALETTE = {
  skin: ["#f6d7bd", "#eec09a", "#d9a07a", "#b97b56", "#8a5a3c"],
  hairColor: ["#1f1a17", "#4a3021", "#7b4a2a", "#b8834f"],
  headColor: ["#2f9c95", "#3b78c2", "#c2414b", "#7a4fb3", "#e0a526", "#ffffff"],
  shirt: ["#3b78c2", "#2f9c95", "#c2414b", "#7a4fb3", "#e0a526", "#45536a"],
  bg: ["#dbe8f7", "#d6f0ee", "#fbe3e4", "#ece3f7", "#fbf0d5", "#e6e9ef"],
};
export const COUNTS = { hair: 5, head: 4, eyes: 2, mouth: 2, glasses: 2 };

export const DEFAULT_AVATAR: AvatarConfig = { skin: 1, hair: 1, hairColor: 0, head: 0, headColor: 0, eyes: 0, mouth: 0, glasses: 0, shirt: 0, bg: 0 };

export function randomAvatar(): AvatarConfig {
  const r = (n: number) => Math.floor(Math.random() * n);
  return {
    skin: r(PALETTE.skin.length), hair: r(COUNTS.hair), hairColor: r(PALETTE.hairColor.length),
    head: r(COUNTS.head), headColor: r(PALETTE.headColor.length), eyes: r(COUNTS.eyes),
    mouth: r(COUNTS.mouth), glasses: r(4) === 0 ? 1 : 0, shirt: r(PALETTE.shirt.length), bg: r(PALETTE.bg.length),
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
  const bg = PALETTE.bg[a.bg] ?? PALETTE.bg[0];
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
        {a.eyes === 0
          ? <g>{eye(49)}{eye(71)}
              <g className="lv-pupil"><circle cx="49.6" cy="58.2" r="4.8" fill="#2b2622" /><circle cx="71.6" cy="58.2" r="4.8" fill="#2b2622" />
                <circle cx="51.4" cy="56" r="1.8" fill="#fff" /><circle cx="73.4" cy="56" r="1.8" fill="#fff" /><circle cx="48" cy="60.4" r=".9" fill="#fff" opacity=".8" /><circle cx="70" cy="60.4" r=".9" fill="#fff" opacity=".8" /></g>
              <rect className="lv-lid" x="41.6" y="48.6" width="14.8" height="16.8" rx="7.4" fill={skin} /><rect className="lv-lid" x="63.6" y="48.6" width="14.8" height="16.8" rx="7.4" fill={skin} /></g>
          : <g fill="none" stroke="#2b2622" strokeWidth="3.2" strokeLinecap="round"><path d="M43.5 58.5 Q49 52.5 54.5 58.5" /><path d="M65.5 58.5 Q71 52.5 76.5 58.5" /></g>}
        <path d="M42 46.5 Q49 43 55 46 M65 46 Q71 43 78 46.5" fill="none" stroke={scarf ? "#3b2a20" : hair} strokeWidth="2.8" strokeLinecap="round" />
        <ellipse cx="60" cy="66" rx="3.6" ry="2.7" fill={skinD} /><ellipse cx="59" cy="65.2" rx="1.3" ry=".8" fill="#fff" opacity=".45" />
        {a.mouth === 0
          ? <path d="M52 72 Q60 78.5 68 72" fill="none" stroke="#7a3b35" strokeWidth="3" strokeLinecap="round" />
          : <g><path d="M50.5 70.5 Q60 84 69.5 70.5 Z" fill="#7a2e2e" stroke="#7a3b35" strokeWidth="2.2" strokeLinejoin="round" /><path d="M52.5 71.5 H67.5 L66.5 73.5 H53.5 Z" fill="#fff" /><ellipse cx="60" cy="78.4" rx="4.2" ry="2" fill="#f07c7c" /></g>}
        {a.glasses === 1 && <g fill="rgba(255,255,255,.16)" stroke="#2d3a4f" strokeWidth="2.6"><circle cx="49" cy="57" r="10" /><circle cx="71" cy="57" r="10" /><path d="M59 56 H61" /></g>}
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
