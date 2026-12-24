import { describe, expect, it } from "vitest";
import { getOutline, hasTracks } from "../content";
import { pathItems, doneChecker, currentItemId, isUnlocked, sectionUnlocked, jumpItem, FINAL_PREFIX } from "./path";

const code = getOutline("code", "fa");
const items = pathItems(code);
const idx = (id: string) => code.sections.findIndex((s) => s.id === id);
const all = (sec: string) => items.filter((it) => it.section === idx(sec)).map((it) => it.id);

describe("software engineering sub-courses", () => {
  it("is eleven independent sub-courses with what each needs", () => {
    expect(hasTracks(code)).toBe(true);
    expect(code.sections.map((s) => s.id)).toEqual(["intro", "web", "python", "dsa", "algo", "datasci", "a11y", "seo", "git", "sql", "ai"]);
    expect(code.sections.map((s) => (s.requires ?? []).map((r) => code.sections[r].id))).toEqual([[], ["intro"], ["intro"], ["intro"], ["dsa"], ["python"], ["web"], ["web"], ["intro"], ["intro"], []]);
  });
  it("keeps everything but the introduction and AI for Everybody locked until it is finished", () => {
    const done = doneChecker(items, []);
    expect(code.sections.map((_, i) => sectionUnlocked(items, i, done))).toEqual([true, false, false, false, false, false, false, false, false, false, true]);
    expect(currentItemId(items, done)).toBe(items[0].id);
  });
  it("opens web, Python and data structures together after the introduction, algorithms after data structures", () => {
    const done = doneChecker(items, all("intro"));
    expect(code.sections.map((_, i) => sectionUnlocked(items, i, done))).toEqual([true, true, true, true, false, false, false, false, true, true, true]);
    const both = doneChecker(items, [...all("intro"), ...all("dsa")]);
    expect(sectionUnlocked(items, idx("algo"), both)).toBe(true);
  });
  it("lets Python and algorithms run side by side without one finishing the other", () => {
    const py = all("python"), algo = all("algo");
    const done = doneChecker(items, [...all("intro"), ...all("dsa"), py[0], algo[0], algo[1]]);
    expect(done(py[1])).toBe(false); // a later algorithm lesson does not mark Python lessons done
    expect(isUnlocked(items, py[1], done)).toBe(true);
    expect(isUnlocked(items, algo[2], done)).toBe(true);
    expect(currentItemId(items, done, idx("python"))).toBe(py[1]);
    expect(currentItemId(items, done, idx("algo"))).toBe(algo[2]);
  });
  it("keeps progress made when the course was one line (old finals count through aliases)", () => {
    const intro = all("intro").filter((id) => !id.startsWith(FINAL_PREFIX));
    const done = doneChecker(items, [...intro, `${FINAL_PREFIX}basics-1`, `${FINAL_PREFIX}basics-2`]);
    expect(done(`${FINAL_PREFIX}intro`)).toBe(true);
    expect(sectionUnlocked(items, idx("web"), done)).toBe(true);
  });
  it("jumps to a sub-course over what it needs only", () => {
    const j = jumpItem(code, items, idx("algo"), doneChecker(items, all("intro")))!;
    expect(j.kind === "exam" && new Set(j.covers)).toEqual(new Set(all("dsa")));
    expect(jumpItem(code, items, idx("web"), doneChecker(items, all("intro")))).toBeNull();
  });
});
