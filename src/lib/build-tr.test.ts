// scripts/build_tr.py: the Turkish course built with the builder German uses (scripts/lang_course.py), named and read
// in Turkish, with «به ترکی» prompts and Turkish lower case for typed answers. Built in a scratch folder from a small
// data file, never over the real course; and German still builds the same through the shared builder.
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const scripts = join(__dirname, "../../scripts");
const python = spawnSync("python3", ["--version"]).status === 0;

const DATA = `
def L(i, n): return (i, "درس " + n, "لوست " + n, "مقدمه", "سریزه",
  [("🏙️", "İstanbul" + n, "استانبول " + n, "استانبول " + n), ("💡", "ışık" + n, "روشنی " + n, "رڼا " + n),
   ("🌸", "çiçek" + n, "گل " + n, "ګل " + n), ("👋", "merhaba" + n, "سلام " + n, "سلام " + n)],
  [("Ben Kabil'de yaşıyorum.", "من در کابل زندگی می‌کنم.", "زه په کابل کې اوسېږم."), ("Meyve seviyorum, örn. elma.", "میوه دوست دارم، مثلاً سیب.", "مېوه خوښوم، لکه مڼه."),
   ("İstanbul çok güzel.", "استانبول خیلی زیباست.", "استانبول ډېر ښکلی دی.")])
SECTIONS = [
  ("tr-a0-x", "A0", "A0 · بخش", "A0 · برخه", "ت", "ت", [("tr-x-a0", "فصل", "څپرکی", "ت", "ت", ["tr-x1", "tr-x2", "tr-x3"])]),
  ("tr-b1-x", "B1", "B1 · بخش", "B1 · برخه", "ت", "ت", [("tr-x-b1", "فصل", "څپرکی", "ت", "ت", ["tr-x4", "tr-x5", "tr-x6"])]),
]
LESSONS = [L("tr-x%d" % i, str(i)) for i in range(1, 7)]
MORE = {"tr-x-b1": {"sentences": [{"text": "Zahra okula gidiyor.", "meaning": {"fa": "زهرا به مکتب می‌رود.", "ps": "زهرا ښوونځي ته ځي."}, "wrong": ["Zahra okulda gidiyor.", "Zahra okula gidiyorum."]}]}}
`;

describe.skipIf(!python)("Turkish course build", () => {
  const dir = mkdtempSync(join(tmpdir(), "barfi-tr-"));
  cpSync(scripts, join(dir, "scripts"), { recursive: true, filter: (f) => !/tr_data_[^/]*\.py$|__pycache__/.test(f) });
  writeFileSync(join(dir, "scripts/tr_data_a0.py"), DATA);
  const out = spawnSync("python3", ["scripts/build_tr.py"], { cwd: dir, encoding: "utf8" });
  const read = (p: string) => JSON.parse(readFileSync(join(dir, "content/courses/tr", p), "utf8"));

  it("builds from whatever parts exist", () => {
    expect(out.status, out.stderr).toBe(0);
    expect(out.stdout).toContain("parts a0: 6 lessons in 2 chapters, 2 sections");
  });
  it("names the course in Dari and Pashto and reads it in tr-TR", () => {
    expect(read("course.json")).toMatchObject({ id: "tr", speech: "tr-TR", name: { fa: "زبان ترکی", ps: "ترکي ژبه" } });
    expect(read("course.json").sections.map((s: { level: { fa: string } }) => s.level.fa)).toEqual(["A0", "B1"]);
  });
  it("asks «به ترکی» in Dari and «په ترکي» in Pashto, and keeps Turkish lower case in typed answers", () => {
    const fa = read("lessons/tr-x1/fa.json"), ps = read("lessons/tr-x1/ps.json");
    expect(fa.practice[0].prompt).toContain("به ترکی");
    expect(ps.practice[0].prompt).toContain("په ترکي");
    expect(fa.sections[0].exampleTitle).toBe("جملهٔ ترکی و معنی");
    // the third concept is the typed one: «çiçek1» stays as it is
    expect(fa.practice[4]).toMatchObject({ type: "fill", answer: ["çiçek1"] });
    const exam = read("units/tr-x-a0/fa.json").exam;
    const typed = exam.find((q: { type: string }) => q.type === "fill");
    expect(typed.answer[0]).toBe("istanbul2"); // İ lowered the Turkish way, never i + a combining dot
    expect(typed.answer[0]).not.toContain("\u0307");
    expect(JSON.stringify(read("lessons/tr-x1/fa.json"))).not.toMatch(/آلمانی|plural|"article"/);
  });
  it("builds each chapter's word-order review from one Turkish sentence, and copies its more.json", () => {
    const r = read("units/tr-x-a0/fa.json").review;
    expect(r.order.join(" ")).toBe("Ben Kabil'de yaşıyorum.");
    expect(readdirSync(join(dir, "content/courses/tr/units/tr-x-b1"))).toContain("more.json");
  });
  it("German builds through the same shared builder", () => {
    const de = mkdtempSync(join(tmpdir(), "barfi-de-shared-"));
    cpSync(scripts, join(de, "scripts"), { recursive: true, filter: (f) => !/__pycache__/.test(f) });
    const r = spawnSync("python3", ["scripts/build_de.py"], { cwd: de, encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    const real = join(__dirname, "../../content/courses/de/course.json");
    expect(readFileSync(join(de, "content/courses/de/course.json"), "utf8")).toBe(readFileSync(real, "utf8"));
    rmSync(de, { recursive: true, force: true });
  });
});
