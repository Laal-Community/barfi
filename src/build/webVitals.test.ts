// Guards for two fixes from a mobile web audit (Lighthouse + axe on the sign-in screen):
// 1. the splash wordmark (the page's Largest Contentful Paint) must never start invisible, or the browser only counts
//    it when something later repaints it (mobile LCP was 6.0 s);
// 2. plain and ghost buttons' text must reach WCAG AA (4.5:1) on their card in light and dark mode.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..", "..");
const read = (f: string) => readFileSync(join(ROOT, f), "utf8");

function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((d) => d + d).join("");
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** The value of a custom property in the first block of `css` that starts with `selector`. */
function token(css: string, selector: string, name: string): string {
  const block = css.slice(css.indexOf(selector + " {"));
  const m = block.slice(0, block.indexOf("}")).match(new RegExp(`${name}:\\s*([^;]+);`));
  if (!m) throw new Error(`${name} not in ${selector}`);
  return m[1].trim();
}

describe("splash wordmark (LCP)", () => {
  const html = read("index.html");
  it("rises in with transform only, never from opacity 0", () => {
    const rule = html.match(/#splash \.sp-name \{[^}]*\}/)![0];
    const anims = rule.match(/animation:([^;]+);/)![1].split(/,(?![^(]*\))/).map((a) => a.trim().split(/\s+/)[0]);
    for (const name of anims) {
      const kf = html.match(new RegExp(`@keyframes ${name} \\{(.*)\\}`))![1];
      expect(kf, `@keyframes ${name}`).not.toMatch(/opacity/);
    }
  });
});

describe("button text contrast (WCAG AA)", () => {
  const styles = read("src/styles.css"), game = read("src/game.css");
  const resolve = (v: string, ...sources: [string, string][]) => {
    const ref = v.match(/^var\((--[\w-]+)\)$/);
    if (!ref) return v;
    for (const [css, sel] of sources) { try { return token(css, sel, ref[1]); } catch { /* next */ } }
    throw new Error(v);
  };
  it("uses --btn-ink for plain and ghost buttons", () => {
    expect(styles).toMatch(/\.btn \{\s*--c: var\(--card\); --s: var\(--line\); --t: var\(--btn-ink\);/);
    expect(styles).toContain(".btn.ghost { --t: var(--btn-ink); }");
  });
  it("light mode: at least 4.5:1 on the white card", () => {
    const ink = resolve(token(styles, ":root", "--btn-ink"), [styles, ":root"]);
    expect(contrast(ink, token(styles, ":root", "--card"))).toBeGreaterThanOrEqual(4.5);
  });
  it("dark mode: at least 4.5:1 on the dark card", () => {
    const ink = resolve(token(game, ':root[data-theme="dark"]', "--btn-ink"), [game, ':root[data-theme="dark"]'], [styles, ":root"]);
    expect(contrast(ink, token(game, ':root[data-theme="dark"]', "--card"))).toBeGreaterThanOrEqual(4.5);
  });
});

// Guards for the medium/low findings of the same audit (sign-in screen, /terms, /privacy).
describe("legal pages (/terms, /privacy)", async () => {
  const { renderLegalPage } = await import("../legal/render.ts");
  const { LEGAL_DOCS } = await import("../legal/content.ts");
  const pages = (["terms", "privacy"] as const).map((id) => [id, renderLegalPage(id, { base: "/" })] as const);
  const count = (html: string, s: string) => html.split(s).length - 1;
  const css = (html: string) => html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
  const rootVar = (block: string, name: string) => block.match(new RegExp(`${name}:(#[0-9a-f]{3,6})`))![1];
  /** `rgba(r,g,b,a)` laid over a solid hex. */
  const over = (rgba: string, hex: string) => {
    const [r, g, b, a] = rgba.match(/[\d.]+/g)!.map(Number);
    const base = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16));
    return "#" + [r, g, b].map((c, i) => Math.round(c * a + base[i] * (1 - a)).toString(16).padStart(2, "0")).join("");
  };

  it("shows the English title and effective date once (header only), other languages keep theirs", () => {
    for (const [id, html] of pages) {
      const doc = LEGAL_DOCS[id];
      expect(count(html, `>${doc.en.title}<`), `${id} title`).toBe(1);
      expect(count(html, `>${doc.en.effective}<`), `${id} date`).toBe(1);
      expect(html).toContain('<article id="en" lang="en" dir="ltr" class="legal-version">\n<h2 class="sr-only">English</h2>'); // keeps h1 > h2 > h3
      for (const l of ["fa", "ps"] as const) expect(html).toContain(`<h2>${doc[l].title}</h2>`);
    }
  });

  it("muted text (footer, dates) reaches 4.5:1 in light and dark mode", () => {
    const style = css(pages[0][1]);
    const light = style.slice(style.indexOf(":root{"));
    const dark = style.slice(style.indexOf("@media (prefers-color-scheme:dark)"));
    const m = rootVar(light, "--muted");
    for (const bg of ["#ffffff", "#f1f5fb", "#eef3f9"]) expect(contrast(m, bg), `${m} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    const md = rootVar(dark, "--muted");
    for (const bg of [rootVar(dark, "--bg"), "#1b2230"]) expect(contrast(md, bg), `${md} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });

  it("header text and language pills reach 4.5:1 on the blue header", () => {
    const style = css(pages[0][1]);
    const header = rootVar(style, "--green");
    expect(style).toMatch(/header p\{margin:0\}/); // no opacity on the effective date
    expect(contrast("#ffffff", header)).toBeGreaterThanOrEqual(4.5);
    const fill = style.match(/nav\.langs a\{[^}]*background:(rgba\([^)]+\))/)![1];
    expect(contrast("#ffffff", over(fill, header))).toBeGreaterThanOrEqual(4.5);
  });

  it("footer links are at least 24px tall (inline-block with padding)", () => {
    expect(css(pages[0][1])).toContain("footer p a{display:inline-block;padding:.2rem 0}");
  });
});

describe("sign-in screen", () => {
  const styles = read("src/styles.css"), account = read("src/components/Account.tsx");
  it("legal links are at least 24px tall", () => {
    expect(styles).toMatch(/\.legal-links a \{ display: inline-block; min-height: 24px;/);
  });
  it("the guest choice is a pill like the other two, not a generic .btn", () => {
    const guest = account.match(/<button[^>]*mg-guest[^>]*>/)![0];
    expect(guest).toContain('className="mg-pill mg-pill-outline mg-guest"');
    expect(styles).toMatch(/\.mg-pill-outline \{ background: transparent; color: #fff;/);
  });
});
