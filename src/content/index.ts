import type { ContentId, CourseId, CourseMeta, Lang, Lesson, UnitFile, UnitMoreText, Characters } from "./schema";
import type { Pack } from "./packs/collect";
import charactersJson from "../../content/characters.json";
import demoStringsJson from "../../content/demo-strings.json";

// Course outlines (course.json) are small and bundled with the app. Lessons and unit files load per
// course and language as separate chunks; the service worker precaches every chunk, so all lessons
// still work offline once the app is installed.
const courseFiles = import.meta.glob<CourseMeta>("../../content/courses/*/course.json", { eager: true, import: "default" });
const packFiles = import.meta.glob<Pack>("./packs/*-*.ts", { import: "default" });

export interface Unit { id: string; title: string; description: string; lessons: string[] }
/** One big unit on the path: one or more chapters (units) shown together. */
export interface UnitGroup { id: string; title: string; description: string; units: number[] }
/** One level of the course (for example English A1): its units by index and its big units (groups) by index. */
export interface Section {
  id: string; level: string; title: string; description: string; units: number[]; groups: number[];
  /** Sub-courses only: the indexes of the sections to finish before this one opens (empty: open from the start). */
  requires?: number[];
  /** Older ids of this section (see CourseSchema). */
  aliases?: string[];
}
/** Whether a course is made of sub-courses (its sections say what they require), so several can be open at once. */
export const hasTracks = (c: Pick<CourseOutline, "sections">) => c.sections.some((s) => s.requires);
export interface CourseOutline {
  id: CourseId; name: string; speech?: string; units: Unit[]; groups: UnitGroup[]; sections: Section[];
  /** Whether the course has real big units (course.json `groups`). Without them every chapter is its own group, so a
   * count of groups would only repeat the count of chapters. */
  hasGroups?: boolean;
}
export interface Course extends CourseOutline {
  lessons: Record<string, Lesson>;
  unitFiles: Record<string, UnitFile>;
  /** Sentence and paragraph material per unit, in the course's language (see UnitMoreSchema). */
  more?: Record<string, UnitMoreText>;
  lang?: Lang;
}

const metas = Object.values(courseFiles);
/** Content that opens another course: English starts with its A0 part (the alphabet and first words), kept in its own
 * folder (content/courses/abc) but shown and taken as the first sections of English. Ids of lessons, chapters and
 * section finals are unique across folders, so progress made in either part keeps working. */
export const PARTS: Partial<Record<CourseId, ContentId[]>> = { en: ["abc"] };
const asGroups = (m: CourseMeta) => m.groups ?? m.units.map((u) => ({ id: u.id, title: u.title, description: u.description, units: [u.id] }));
function metaOf(id: CourseId): CourseMeta | undefined {
  const own = metas.find((m) => m.id === id);
  const parts = (PARTS[id] ?? []).map((p) => metas.find((m) => m.id === p)).filter((m): m is CourseMeta => !!m);
  if (!own || !parts.length) return own;
  const all = [...parts, own];
  const sectionsOf = (m: CourseMeta) => m.sections ?? [{ id: m.id, level: m.name, title: m.name, description: m.name, units: m.units.map((u) => u.id) }];
  return {
    ...own,
    sections: all.flatMap(sectionsOf),
    units: all.flatMap((m) => m.units),
    groups: all.some((m) => m.groups) ? all.flatMap(asGroups) : undefined,
  };
}
/** The ids of a course's sections that come from its parts (English: its A0 sections). */
export const partSections = (id: CourseId): string[] =>
  (PARTS[id] ?? []).flatMap((p) => { const m = metas.find((x) => x.id === p); return m?.sections?.map((s) => s.id) ?? (m ? [m.id] : []); });
const outlines = new Map<string, CourseOutline>();
export function getOutline(id: CourseId, lang: Lang): CourseOutline {
  const k = `${id}:${lang}`;
  if (!outlines.has(k)) {
    const meta = metaOf(id);
    if (!meta) throw new Error(`Unknown course ${id}`);
    outlines.set(k, {
      id, name: meta.name[lang], speech: meta.speech, hasGroups: !!meta.groups?.length,
      units: meta.units.map((u) => ({ id: u.id, title: u.title[lang], description: u.description[lang], lessons: u.lessons })),
      groups: meta.groups
        ? meta.groups.map((g) => ({ id: g.id, title: g.title[lang], description: g.description[lang], units: g.units.map((id) => meta.units.findIndex((u) => u.id === id)) }))
        : meta.units.map((u, i) => ({ id: u.id, title: u.title[lang], description: u.description[lang], units: [i] })),
      sections: [],
    });
    const o = outlines.get(k)!;
    const unitIndex = (id: string) => meta.units.findIndex((u) => u.id === id);
    o.sections = meta.sections
      ? meta.sections.map((sec) => {
          const units = sec.units.map(unitIndex);
          return { id: sec.id, level: sec.level[lang], title: sec.title[lang], description: sec.description[lang], units,
            groups: o.groups.map((g, gi) => (units.includes(g.units[0]) ? gi : -1)).filter((gi) => gi >= 0),
            ...(sec.requires ? { requires: sec.requires.map((r) => {
              const at = meta.sections!.findIndex((x) => x.id === r);
              if (at < 0) throw new Error(`Section ${sec.id} of ${id} requires an unknown section ${r}`);
              return at;
            }) } : {}),
            ...(sec.aliases ? { aliases: sec.aliases } : {}) };
        })
      : [{ id: "all", level: "", title: o.name, description: "", units: meta.units.map((_, i) => i), groups: o.groups.map((_, gi) => gi) }];
  }
  return outlines.get(k)!;
}

const cache = new Map<string, Course>();
const pending = new Map<string, Promise<Course>>();

/** The course if it is already loaded, otherwise undefined (call loadCourse). */
export const peekCourse = (id: CourseId, lang: Lang): Course | undefined => cache.get(`${id}:${lang}`);

export function loadCourse(id: CourseId, lang: Lang): Promise<Course> {
  const k = `${id}:${lang}`;
  const hit = cache.get(k);
  if (hit) return Promise.resolve(hit);
  if (!pending.has(k)) {
    const loads = [id, ...(PARTS[id] ?? [])].map((c) => packFiles[`./packs/${c}-${lang}.ts`]);
    if (loads.some((l) => !l)) return Promise.reject(new Error(`Unknown course ${k}`));
    const load = () => Promise.all(loads.map((l) => l!())).then((packs): Pack => ({
      ...packs[0],
      lessons: Object.assign({}, ...packs.map((p) => p.lessons)),
      unitFiles: Object.assign({}, ...packs.map((p) => p.unitFiles)),
      more: Object.assign({}, ...packs.map((p) => p.more ?? {})),
    }));
    pending.set(k, load().then((pack) => {
      const course: Course = { ...getOutline(id, lang), ...pack };
      cache.set(k, course);
      return course;
    }, async (e) => {
      // Offline with the lesson file missing from the cache: open the lessons saved for offline use (lib/offline).
      const outline = getOutline(id, lang);
      const saved = await import("../lib/offline").then((m) => m.offlineCourse(outline, id, lang)).catch(() => null);
      if (!saved) throw e;
      const stub: Lesson = { title: "", duration: "", lead: "", concept: [], sections: [], practice: [] };
      const lessons = Object.fromEntries(outline.units.flatMap((u) => u.lessons).map((l) => [l, saved.lessons[l] ?? stub]));
      return { ...saved, lessons, lang }; // not cached: the full file loads next time the connection is back
    }).finally(() => pending.delete(k)));
  }
  return pending.get(k)!;
}

export const COURSE_IDS: CourseId[] = ["code", "en", "de", "tr"];
/** The courses a learner picks between (English includes its A0 part). */
export const PICK_COURSES: CourseId[] = COURSE_IDS;
/** A saved course id as a course today: the old separate A0 course ("abc") is now the start of English; the old DSA
 * course is part of programming, and the data science course ("ds") is now the Data science sub-course of software engineering. */
export const asCourse = (id: string): CourseId => (id === "abc" ? "en" : id === "dsa" || id === "ds" ? "code" : (COURSE_IDS as string[]).includes(id) ? (id as CourseId) : "code");
/** Courses that teach a language (English, German, Turkish): read aloud, with sentences, listening, speaking and words learned. */
export const LANGUAGE_COURSES: readonly CourseId[] = ["en", "de", "tr"];
export const isLanguageCourse = (id: string): boolean => (LANGUAGE_COURSES as readonly string[]).includes(id);
/** The language a course teaches, by name in Dari and Pashto ("انگلیسی", "آلمانی"), for prompts such as «به … بنویس». */
export const LANGUAGE_NAME: Partial<Record<CourseId, Record<Lang, string>>> = {
  en: { fa: "انگلیسی", ps: "انګلیسي" },
  de: { fa: "آلمانی", ps: "الماني" },
  tr: { fa: "ترکی", ps: "ترکي" },
};
/** The big unit (group) a chapter belongs to. */
export const groupOf = (course: CourseOutline, unit: number) => Math.max(0, course.groups.findIndex((g) => g.units.includes(unit)));
/** The section a chapter belongs to. */
export const sectionOf = (course: CourseOutline, unit: number) => Math.max(0, course.sections.findIndex((s) => s.units.includes(unit)));
export const characters = charactersJson as Characters;
export const demoStrings = demoStringsJson as Record<Lang, Record<string, string>>;
export const img = (file: string) => `${import.meta.env.BASE_URL}img/${file}`;
