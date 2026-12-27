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
