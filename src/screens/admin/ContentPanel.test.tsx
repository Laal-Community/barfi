// @vitest-environment jsdom
// The admin page's Content tab: every sub-course is listed, a lesson opens whole with its right answers marked,
// search finds lessons by title, and moving between lessons works.
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import ContentPanel from "./ContentPanel";
import { loadCourse } from "../../content";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null, host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); });
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
async function mount() {
  await loadCourse("code", "fa");
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  await act(async () => { root!.render(<ContentPanel />); });
  for (let i = 0; i < 5 && !host.querySelector(".adm-sec"); i++) await tick();
  return host;
}
const click = async (el: Element | null | undefined) => { await act(async () => { (el as HTMLElement).click(); }); };

describe("Content tab", () => {
  beforeAll(async () => { await loadCourse("code", "fa"); }, 60_000); // the first load reads every lesson file

  it("lists every sub-course of the programming course with its chapters", async () => {
    const el = await mount();
    const course = await loadCourse("code", "fa");
    expect(el.querySelectorAll(".adm-sec").length).toBe(course.sections.length);
    expect(el.querySelectorAll(".adm-unit").length).toBe(course.units.length);
  });

  it("opens a lesson whole, marks the right answer and steps to the next lesson", async () => {
    const el = await mount();
    const course = await loadCourse("code", "fa");
    const first = course.units[0].lessons[0];
    await click(el.querySelector(".adm-lesson-link"));
    expect(el.querySelector(".adm-lesson h3")?.textContent).toBe(course.lessons[first].title);
    expect(el.querySelectorAll(".adm-cq").length).toBeGreaterThanOrEqual(course.lessons[first].practice.length);
    expect(el.querySelector(".adm-cq-opts li.ok, .adm-cq-ans.ok")).not.toBeNull();
    const next = [...el.querySelectorAll(".adm-lnav button")].find((b) => b.textContent?.includes("بعدی"));
    await click(next);
    expect(el.querySelector(".adm-lesson h3")?.textContent).toBe(course.lessons[course.units.flatMap((u) => u.lessons)[1]].title);
  });

  it("finds lessons by title", async () => {
    const el = await mount();
    const input = el.querySelector<HTMLInputElement>("input[type=search]")!;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      set.call(input, "هوش مصنوعی"); input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const hits = [...el.querySelectorAll(".adm-lesson-link")].map((b) => b.textContent ?? "");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.includes("هوش مصنوعی"))).toBe(true);
  });
});
