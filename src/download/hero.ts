// The /download page's script (bundled on its own by ./plugin.ts): 3D Barfi cheering the visitor on above the download
// buttons, the newest GitHub release's version beside the direct download, the active language in the switcher, and
// the direct button's "download started" moment. Everything here is extra: the page works without it (still picture,
// static version, links that just download).
import type { CharacterHandle } from "../three/characterScene";

const LANGS = ["fa", "ps", "en"] as const;
type Lang = (typeof LANGS)[number];
const DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const local = (s: string, lang: Lang) => (lang === "en" ? s : s.replace(/\d/g, (c) => DIGITS[+c]));
const lang = (): Lang => { const h = location.hash.slice(1); return (LANGS as readonly string[]).includes(h) ? (h as Lang) : "fa"; };

const base = document.documentElement.dataset.base ?? "/";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- Active language (the CSS already shows it; this keeps aria-current right for screen readers) ----
function markLang() {
  const l = lang();
  document.querySelectorAll<HTMLAnchorElement>("nav.langs a").forEach((a) => {
    if (a.hash === `#${l}`) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  });
  document.documentElement.lang = l;
  document.documentElement.dir = l === "en" ? "ltr" : "rtl";
}
addEventListener("hashchange", markLang);
markLang();

// ---- Newest release's version beside the direct download ----
const api = document.documentElement.dataset.releaseApi;
if (api) {
  fetch(api, { headers: { accept: "application/vnd.github+json" } })
    .then((r) => (r.ok ? r.json() : null))
    .then((rel: { tag_name?: string } | null) => {
      const v = rel?.tag_name?.replace(/^v/, "");
      if (!v || !/^\d+\.\d+\.\d+$/.test(v)) return;
      document.querySelectorAll<HTMLElement>("[data-gh-version]").forEach((el) => {
        const l = (el.closest("[lang]")?.getAttribute("lang") ?? "fa") as Lang;
        el.textContent = `\u2066${local(v, l)}\u2069`;
      });
    })
    .catch(() => {});
}

// ---- 3D Barfi ----
let barfi: CharacterHandle | null = null;
let busy = false;
const pick = (kind: string) => {
  const list = barfi?.clips.filter((c) => c.startsWith(`${kind}_`)) ?? [];
  return list[Math.floor(Math.random() * list.length)];
};
function act(kind: string, then = "encourage") {
  if (!barfi || busy) return;
  const clip = pick(kind);
  if (!clip) return;
  busy = true;
  barfi.play(clip, { loop: false });
  setTimeout(() => { busy = false; const idle = pick(then) ?? pick("idle"); if (idle) barfi?.play(idle, { loop: true }); }, 2600);
}

async function start3d() {
  const host = document.getElementById("barfi3d");
  if (!host) return;
  const probe = document.createElement("canvas");
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData || !(probe.getContext("webgl2") || probe.getContext("webgl"))) return;
  try {
    const [glb, { createCharacter }] = await Promise.all([
      fetch(`${base}3d/barfi.glb`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }),
      import("../three/characterScene"),
    ]);
    const lowEnd = (navigator.hardwareConcurrency ?? 4) <= 4;
    barfi = await createCharacter(host, "barfi", glb, {
      dpr: Math.min(devicePixelRatio || 1, 2), calm: reduce, lowEnd, frame: "body",
      onLost: () => { host.classList.remove("live"); barfi?.dispose(); barfi = null; },
    });
    host.classList.add("live");
    const hello = pick("wave");
    if (hello) { busy = true; barfi.play(hello, { loop: false }); setTimeout(() => { busy = false; const e = pick("encourage"); if (e) barfi?.play(e, { loop: true }); }, 2400); }
    // Pause when off screen or the tab is hidden.
    const io = new IntersectionObserver(([e]) => barfi?.setRunning(e.isIntersecting && !document.hidden));
    io.observe(host);
    document.addEventListener("visibilitychange", () => barfi?.setRunning(!document.hidden));
    host.addEventListener("click", () => act("dance"));
  } catch { /* keep the still picture */ }
}
if ("requestIdleCallback" in window) requestIdleCallback(() => void start3d(), { timeout: 1500 });
else setTimeout(() => void start3d(), 300);

// ---- Buttons ----
document.querySelectorAll<HTMLAnchorElement>(".dl").forEach((a) => {
  a.addEventListener("pointerenter", () => act("cheer"));
  a.addEventListener("focus", () => act("cheer"));
});
document.querySelectorAll<HTMLAnchorElement>(".dl.direct").forEach((a) => {
  a.addEventListener("click", () => {
    a.classList.add("started");
    barfi?.burst();
    busy = false; act("celebrate");
    setTimeout(() => a.classList.remove("started"), 4000);
  });
});
