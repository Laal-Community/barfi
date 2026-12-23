// scripts/build_de.py: extra chapters (scripts/de_data_extra.py) join their section or open a new one in level order,
// and plurals (scripts/de_plurals.py) reach the lesson files. Built in a scratch folder, never over the real course.
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const scripts = join(__dirname, "../../scripts");
const python = spawnSync("python3", ["--version"]).status === 0;

const EXTRA = `
def L(i, n): return (i, "درس " + n, "لوست " + n, "مقدمه", "سریزه",
  [("🪑", "der Testtisch" + n, "میز " + n, "مېز " + n), ("🚪", "die Testtür" + n, "در " + n, "دروازه " + n),
   ("📘", "das Testbuch" + n, "کتاب " + n, "کتاب " + n), ("👋", "hallo" + n, "سلام " + n, "سلام " + n)],
  [("Das ist mein Testtisch.", "این میز من است.", "دا زما مېز دی."), ("Ich habe ein Testbuch.", "من یک کتاب دارم.", "زه یو کتاب لرم."),
   ("Wo ist die Testtür?", "در کجاست؟", "دروازه چېرته ده؟")])
SECTIONS = [
  ("de-a1-1", "A1", "x", "x", "x", "x", [("de-x-a1", "فصل", "څپرکی", "ت", "ت", ["de-x1", "de-x2", "de-x3"])]),
  ("de-b1-extra", "B1", "بخش", "برخه", "ت", "ت", [("de-x-b1", "فصل", "څپرکی", "ت", "ت", ["de-x4", "de-x5", "de-x6"])]),
]
LESSONS = [L("de-x%d" % i, str(i)) for i in range(1, 7)]
`;

describe.skipIf(!python)("German course build", () => {
  const dir = mkdtempSync(join(tmpdir(), "barfi-de-"));
  cpSync(scripts, join(dir, "scripts"), { recursive: true, filter: (f) => !/de_data_extra\.py$|__pycache__/.test(f) });
  writeFileSync(join(dir, "scripts/de_data_extra.py"), EXTRA);
  const plurals = join(dir, "scripts/de_plurals.py");
  const had = existsSync(plurals) ? readFileSync(plurals, "utf8") : "PLURALS = {}\n";
  writeFileSync(plurals, `${had}\nPLURALS["der Testtisch1"] = "die Testtische1"\nPLURALS["das Testbuch1"] = None\n`);
  const out = spawnSync("python3", ["scripts/build_de.py"], { cwd: dir, encoding: "utf8" });
  const course = () => JSON.parse(readFileSync(join(dir, "content/courses/de/course.json"), "utf8"));

  it("builds", () => { expect(out.status, out.stderr).toBe(0); });
  it("adds chapters of an existing section to the end of that section", () => {
    const c = course();
    const a1 = c.sections.find((s: { id: string }) => s.id === "de-a1-1");
    expect(a1.units[a1.units.length - 1]).toBe("de-x-a1");
    expect(c.sections.filter((s: { id: string }) => s.id === "de-a1-1")).toHaveLength(1);
    expect(a1.title.fa).not.toBe("x"); // the section keeps its own title
  });
  it("puts a new section after the last one of its level, before the next level", () => {
    const levels: string[] = course().sections.map((s: { level: { fa: string } }) => s.level.fa);
    const ids: string[] = course().sections.map((s: { id: string }) => s.id);
    const at = ids.indexOf("de-b1-extra");
    expect(levels[at]).toBe("B1");
    expect(levels.slice(0, at).every((l) => ["A0", "A1", "A2", "B1"].includes(l))).toBe(true);
    expect(levels.slice(at + 1).every((l) => !["A0", "A1", "A2"].includes(l))).toBe(true);
    expect(course().units.map((u: { id: string }) => u.id)).toEqual(course().sections.flatMap((s: { units: string[] }) => s.units));
  });
  it("writes each noun's plural into its lesson files, and none when there is no plural", () => {
    for (const lang of ["fa", "ps"]) {
      const l = JSON.parse(readFileSync(join(dir, `content/courses/de/lessons/de-x1/${lang}.json`), "utf8"));
      expect(l.concept[0]).toMatchObject({ term: "der Testtisch1", plural: "die Testtische1" });
      expect(l.concept[2].plural).toBeUndefined();
      expect(l.concept[3].plural).toBeUndefined();
    }
    expect(readdirSync(join(dir, "content/courses/de/units"))).toContain("de-x-b1");
  });
});
