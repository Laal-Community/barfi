// Safe areas (the status bar, the gesture handle or 3-button navigation bar, cutouts): every stylesheet pads with the
// --safe-* variables from src/styles.css, never with bare env(safe-area-inset-*). On Android the WebView often reports
// env() as 0 when the app draws edge to edge, so a bare env() put the course sheet's "go to this course" button under
// the navigation bar; --safe-* also takes the overlap the app measures natively (--sat/--sab/--sal/--sar).
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..", "..");
const SRC = join(ROOT, "src");

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? cssFiles(join(dir, e.name)) : e.name.endsWith(".css") ? [join(dir, e.name)] : []);
}
const read = (f: string) => readFileSync(f, "utf8");
/** One CSS rule's declarations, by its exact selector. */
function rule(css: string, selector: string): string {
  const i = css.indexOf(`${selector} {`);
  if (i < 0) throw new Error(`no rule ${selector}`);
  return css.slice(i, css.indexOf("}", i));
}

const SIDES = ["top", "bottom", "left", "right"] as const;
const NATIVE = { top: "--sat", bottom: "--sab", left: "--sal", right: "--sar" } as const;

describe("safe areas", () => {
  const styles = read(join(SRC, "styles.css"));

  it("defines --safe-* as the larger of env(), the app's measured insets and Capacitor's", () => {
    for (const side of SIDES) {
      const m = styles.match(new RegExp(`--safe-${side}:\\s*([^;]+);`));
      expect(m, side).toBeTruthy();
      const v = m![1];
      expect(v.startsWith("max(")).toBe(true);
      expect(v).toContain(`env(safe-area-inset-${side}, 0px)`);
      expect(v).toContain(`var(${NATIVE[side]}, 0px)`); // unset on the web and iOS: 0, so env() alone decides there
      expect(v).toContain(`var(--safe-area-inset-${side}, 0px)`);
    }
  });

  it("no stylesheet uses env(safe-area-inset-*) outside those definitions", () => {
    const offenders: string[] = [];
    for (const f of cssFiles(SRC)) {
      // Comments may name env(); only declarations count. Keep the line breaks so line numbers stay right.
      read(f).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, "")).split("\n").forEach((line, i) => {
        if (/env\(\s*safe-area-inset-/.test(line) && !/^\s*--safe-(top|bottom|left|right):/.test(line)) offenders.push(`${f.slice(ROOT.length + 1)}:${i + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it("every fixed or sticky bar at the bottom of the screen clears the navigation bar", () => {
    const game = read(join(SRC, "game.css"));
    const polish = read(join(SRC, "polish.css"));
    // The course sheet's "go to this course" footer: sticks flush and carries the safe area itself.
    expect(rule(game, ".cs-foot")).toMatch(/bottom: 0;/);
    expect(rule(game, ".cs-foot")).toContain("var(--safe-bottom)");
    expect(rule(game, ".sheet.course-sheet")).toContain("padding-bottom: 0");
    expect(rule(game, ".sheet")).toContain("var(--safe-bottom)");
    // Bottom tab bar, lesson check/continue footer, modals, toasts above the bar.
    expect(rule(styles, ".bottomnav")).toContain("var(--safe-bottom)");
    expect(polish).toMatch(/\.bottomnav \{[^}]*var\(--safe-bottom\)/);
    expect(rule(styles, ".session-foot")).toContain("var(--safe-bottom)");
    expect(rule(styles, ".modal-card")).toContain("var(--safe-bottom)");
    expect(rule(game, ".undo-bar")).toContain("var(--safe-bottom)");
    // Scrolling screens end above the fixed bars.
    expect(rule(styles, ".session-body")).toContain("var(--safe-bottom)");
    expect(polish).toMatch(/\.main \{ padding-bottom: calc\(\d+px \+ var\(--safe-bottom\)\)/);
  });

  it("the launch screen in index.html uses the measured inset too", () => {
    const html = read(join(ROOT, "index.html"));
    expect(html).toContain("var(--sab, 0px)");
  });
});
