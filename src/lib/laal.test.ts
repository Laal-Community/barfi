import { describe, expect, it, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { isDari, usesLaal, laalHintSeen, markLaalHintSeen, relayoutLaal } from "./laal";

const root = join(__dirname, "../..");

describe("Laal: which typed answers use it", () => {
  it("tells Dari from Pashto, English and code", () => {
    expect(isDari("خالی")).toBe(true);
    expect(isDari("می‌روم")).toBe(true);
    expect(isDari("تش")).toBe(true); // no Pashto-only letter: reads as Dari
    expect(isDari("ښه")).toBe(false);
    expect(isDari("درې")).toBe(false);
    expect(isDari("alt=\"\"")).toBe(false);
    expect(isDari("۳")).toBe(false); // a digit is not a word
  });

  it("only a Dari lesson's typed answer that accepts Dari", () => {
    const fill = { type: "fill", answer: ["3", "۳", "سه"] };
    expect(usesLaal(fill, "fa")).toBe(true);
    expect(usesLaal(fill, null)).toBe(true); // no language chosen yet: Dari, the app's default
    expect(usesLaal(fill, "ps")).toBe(false);
    expect(usesLaal({ type: "fill", answer: ["cat"] }, "fa")).toBe(false);
    expect(usesLaal({ type: "fill", answer: ["Proponents argue"], sentence: true }, "fa")).toBe(false);
    expect(usesLaal({ type: "mcq", answer: 0 }, "fa")).toBe(false);
  });

  it("is used by Dari lessons with Dari answers and by no Pashto lesson", () => {
    const counts = { fa: 0, ps: 0 };
    const walk = (o: unknown, lang: "fa" | "ps") => {
      if (Array.isArray(o)) o.forEach((v) => walk(v, lang));
      else if (o && typeof o === "object") {
        const q = o as { type?: string; answer?: unknown; sentence?: boolean };
        if (typeof q.type === "string" && usesLaal({ ...q, type: q.type }, lang)) counts[lang]++;
        Object.values(o).forEach((v) => walk(v, lang));
      }
    };
    const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
    for (const f of files(join(root, "content/courses"))) {
      const lang = f.endsWith("/fa.json") ? "fa" : f.endsWith("/ps.json") ? "ps" : null;
      if (lang) walk(JSON.parse(readFileSync(f, "utf8")), lang);
    }
    expect(counts.fa).toBeGreaterThan(0);
    expect(counts.ps).toBe(0);
  }, 60_000);
});

describe("Laal: the font file", () => {
  it("is a woff2 that matches laal-font.json, with its licence", () => {
    const dir = join(root, "public/fonts/laal");
    const font = readFileSync(join(dir, "LaalLite-Regular.woff2"));
    const meta = JSON.parse(readFileSync(join(dir, "laal-font.json"), "utf8"));
    expect(font.subarray(0, 4).toString("latin1")).toBe("wOF2");
    expect(font.length).toBe(meta.bytes);
    expect(createHash("sha256").update(font).digest("hex")).toBe(meta.sha256);
    expect(readFileSync(join(dir, "OFL-Laal.txt"), "utf8")).toContain("SIL OPEN FONT LICENSE");
    // The stylesheet points at this file.
    // Laal Lite, the small edition, served as the family "Laal"; the full edition is not shipped.
    expect(meta.edition).toBe("lite");
    expect(meta.source).toMatch(/\/LaalLite-Regular\.woff2$/);
    expect(font.length).toBeLessThan(500 * 1024);
    expect(existsSync(join(dir, "Laal-Regular.woff2"))).toBe(false);
    const css = readFileSync(join(root, "src/laal.css"), "utf8");
    expect(css).toContain('url("/fonts/laal/LaalLite-Regular.woff2")');
    expect(css).toMatch(/font-family:\s*"Laal";/);
  });
});

describe("Laal: hint and relayout", () => {
  beforeEach(() => { try { localStorage.removeItem("barfi-laal-hint"); } catch { /* no storage */ } });
  it("remembers the hint was shown", () => {
    if (typeof localStorage === "undefined") return;
    expect(laalHintSeen()).toBe(false);
    markLaalHintSeen();
    expect(laalHintSeen()).toBe(true);
  });
  it("switches font-feature-settings on every input", () => {
    const el = { dataset: {} as Record<string, string>, style: { fontFeatureSettings: "" } } as unknown as HTMLElement;
    relayoutLaal(el); const a = el.style.fontFeatureSettings;
    relayoutLaal(el); const b = el.style.fontFeatureSettings;
    expect(a).not.toBe(b);
    expect(a).toContain('"calt" 1'); expect(b).toContain('"calt" 1');
  });
});
