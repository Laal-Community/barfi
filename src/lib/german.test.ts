// The German course works like English everywhere a language course is special: speech, answers, text direction,
// placement, certificates and the interface words. The data science course is gone and old saves still open.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { asCourse, getOutline, isLanguageCourse, COURSE_IDS, PICK_COURSES, LANGUAGE_NAME } from "../content";
import { isCorrect } from "./grading";
import { plain, sameSentence } from "./exercises";
import { bidiRuns } from "./bidi";
import { speechLangFor, speechLang, setSpeechLang, SPEECH_LANGS } from "./speech";
import { parseProgress } from "./progress";
import { uiFor, UI } from "../i18n/ui";
import { a0Items } from "../screens/Onboarding";
import { doneTracks } from "../share/milestones";
import { trackNameEn, courseNameEn } from "../share/text";
import { pathItems, FINAL_PREFIX } from "./path";
import { useStore } from "../store";

const courses = join(__dirname, "../../content/courses");

describe("courses", () => {
  it("offers programming, English, German and Turkish, in that order, and no data science", () => {
    expect(COURSE_IDS).toEqual(["code", "en", "de", "tr"]);
    expect(PICK_COURSES).toEqual(["code", "en", "de", "tr"]);
    expect(isLanguageCourse("de") && isLanguageCourse("en") && !isLanguageCourse("code")).toBe(true);
    expect(LANGUAGE_NAME.de).toEqual({ fa: "آلمانی", ps: "الماني" });
  });
  it("moves a saved data science course to programming without crashing", () => {
    expect(asCourse("ds")).toBe("code");
    expect(asCourse("dsa")).toBe("code");
    expect(asCourse("abc")).toBe("en");
    expect(asCourse("de")).toBe("de");
    expect(parseProgress({ course: "ds" }).course).toBe("code");
    expect(parseProgress({ course: "de" }).course).toBe("de");
    const p = parseProgress({ course: "ds", daily: { date: "2026-12-20", quests: ["d-ds1"], claimed: [], lessons: 1, correct: 2, words: 0, combo: 1, code: 0, ds: 1, perfect: 0, replays: [], practice: 0 } });
    expect(p.daily.lessons).toBe(1);
    expect("ds" in p.daily).toBe(false);
  });
});

describe("speech", () => {
  it("reads each language course in its own language, the same as its course.json", () => {
    expect(speechLangFor("de")).toBe("de-DE");
    expect(speechLangFor("en")).toBe("en-US");
    expect(speechLangFor("code")).toBe("en-US");
    for (const id of ["en", "de"]) {
      const meta = JSON.parse(readFileSync(join(courses, id, "course.json"), "utf8"));
      expect(meta.speech, id).toBe(SPEECH_LANGS[id]);
    }
  });
  it("follows the course the learner is taking", () => {
    useStore.getState().setCourse("de");
    expect(speechLang()).toBe("de-DE");
    useStore.getState().setCourse("en");
    expect(speechLang()).toBe("en-US");
    setSpeechLang(undefined);
    expect(speechLang()).toBe("en-US");
  });
});

describe("German answers", () => {
  it("accepts ä ö ü ß and their keyboard forms ae oe ue ss", () => {
    const q = (answer: string) => ({ type: "fill" as const, prompt: "?", answer: [answer] });
    expect(isCorrect(q("die Straße"), "die Strasse")).toBe(true);
    expect(isCorrect(q("das Mädchen"), "das Maedchen")).toBe(true);
    expect(isCorrect(q("das Mädchen"), "Das Mädchen")).toBe(true);
    expect(isCorrect(q("schön"), "schoen")).toBe(true);
    expect(isCorrect(q("über"), "ueber")).toBe(true);
    expect(isCorrect(q("groß"), "GROSS")).toBe(true);
    expect(isCorrect({ type: "fill", prompt: "?", answer: ["Ich heiße Zahra."], sentence: true }, "ich heisse zahra")).toBe(true);
    expect(isCorrect(q("der Tisch"), "die Tür")).toBe(false);
  });
  it("hears and compares sentences the same way", () => {
    expect(plain("Grüß Gott!")).toBe(plain("gruess gott"));
    expect(sameSentence("Wie heißt du", "Wie heisst du?").ok).toBe(true);
  });
  it("keeps German words with umlauts in one left-to-right piece inside Dari text", () => {
    const runs = bidiRuns("«Übung» یعنی تمرین");
    expect(runs.find((r) => r.ltr)?.text).toBe("Übung");
    expect(bidiRuns("«die Ärztin» یعنی داکتر زن").find((r) => r.ltr)?.text).toBe("die Ärztin");
  });
});

describe("German interface words", () => {
  it("names German where the English course names English", () => {
    for (const lang of ["fa", "ps"] as const) {
      const de = uiFor(lang, "de"), en = uiFor(lang, "en");
      expect(en).toBe(UI[lang]);
      expect(de.arrangeTitle).toContain(LANGUAGE_NAME.de![lang]);
      expect(de.listenPh).toContain(LANGUAGE_NAME.de![lang]);
      expect(de.altWrite).toContain(LANGUAGE_NAME.de![lang]);
      expect(de.questText.words("۱۰")).toContain(LANGUAGE_NAME.de![lang]);
      for (const k of ["arrangeTitle", "listenPh", "speakHint", "altWrite", "altChoose", "voiceTitle"] as const) expect(de[k], k).not.toContain(LANGUAGE_NAME.en![lang]);
      expect(de.voiceSample).toMatch(/Deutsch/);
      expect(de.courses.de[1]).toBe(lang === "fa" ? "زبان آلمانی" : "الماني ژبه");
      expect(de.levelsDe).toHaveLength(de.levelsEn.length);
      expect(de.whyBy.de.reasons).toHaveLength(de.whyBy.de.replies.length);
    }
  });
});

describe("German placement and certificates", () => {
  const o = getOutline("de", "fa");
  const a0 = o.sections.filter((s) => s.level === "A0");
  it("starts from A0, and a learner who knows some German starts at A1", () => {
    expect(o.sections[0].level).toBe("A0");
    const skip = a0Items(o);
    expect(skip).toEqual(a0.map((s) => `${FINAL_PREFIX}${s.id}`));
    const items = pathItems(o);
    expect(items.some((it) => skip.includes(it.id))).toBe(true);
  });
  it("gives no A0 certificate for passing over A0, but does for A0 really taken", () => {
    const skip = a0Items(o);
    expect(doneTracks(o, skip).some((t) => t.level === "A0")).toBe(false);
    const all = pathItems(o).filter((it) => a0.some((s) => o.sections[it.section]?.id === s.id)).map((it) => it.id);
    expect(doneTracks(o, all).some((t) => t.level === "A0")).toBe(true);
  });
  it("names German tracks in English for certificates", () => {
    expect(courseNameEn("de")).toBe("German");
    expect(trackNameEn("de", "B1")).toBe("German B1");
  });
});
