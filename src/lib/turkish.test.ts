// The Turkish course works like German and English everywhere a language course is special: speech (tr-TR), answers
// (Turkish İ/I and ç ğ ı ö ş ü), text direction, placement, certificates, quests, the interface words and the
// TYS-style practice exams. German-only parts (der/die/das, plurals, the article drill) never reach it.
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { asCourse, getOutline, isLanguageCourse, loadCourse, COURSE_IDS, PICK_COURSES, LANGUAGE_NAME } from "../content";
import { isCorrect, grade } from "./grading";
import { plain, sameSentence, oneSentence } from "./exercises";
import { bidiRuns } from "./bidi";
import { speechLangFor, speechLang, SPEECH_LANGS } from "./speech";
import { normAnswer, turkishLower, foldTurkish } from "./text";
import { parseProgress } from "./progress";
import { questById } from "./quests";
import { uiFor, UI } from "../i18n/ui";
import { courseStrings, germanStrings } from "../i18n/german";
import { a0Items } from "../screens/Onboarding";
import { doneTracks } from "../share/milestones";
import { trackNameEn, courseNameEn } from "../share/text";
import { pathItems, FINAL_PREFIX } from "./path";
import { isGermanCourse, articleQuestions } from "./german";
import { lessonExercises } from "./curve";
import { unitQuestions } from "./mistakes";
import { goetheExam, goetheItem, goetheLevels, practiceExamId, goetheId, isGoetheId, levelOfGoetheId, hasPracticeExams, isTurkishCourse } from "./goethe";
import { asksForVoice } from "./courseVoice";
import { LETTER_KEYS, TURKISH_KEYS, TURKISH_KEYS_UPPER } from "../components/UmlautKeys";
import { useStore } from "../store";

const courses = join(__dirname, "../../content/courses");
const fill = (answer: string, sentence = false) => ({ type: "fill" as const, prompt: "?", answer: [answer], ...(sentence ? { sentence } : {}) });
afterEach(() => { useStore.getState().setCourse("code"); });

describe("the Turkish course", () => {
  it("comes after programming, English and German, and is a language course", () => {
    expect(COURSE_IDS).toEqual(["code", "en", "de", "tr"]);
    expect(PICK_COURSES.at(-1)).toBe("tr");
    expect(isLanguageCourse("tr")).toBe(true);
    expect(LANGUAGE_NAME.tr).toEqual({ fa: "ترکی", ps: "ترکي" });
    expect(asCourse("tr")).toBe("tr");
    expect(parseProgress({ course: "tr" }).course).toBe("tr");
  });
  it("is named زبان ترکی / ترکي ژبه and read in tr-TR, like its course.json", () => {
    const meta = JSON.parse(readFileSync(join(courses, "tr", "course.json"), "utf8"));
    expect(meta).toMatchObject({ id: "tr", speech: "tr-TR", name: { fa: "زبان ترکی", ps: "ترکي ژبه" } });
    expect(SPEECH_LANGS.tr).toBe("tr-TR");
    expect(speechLangFor("tr")).toBe("tr-TR");
    useStore.getState().setCourse("tr");
    expect(speechLang()).toBe("tr-TR");
  });
  it("has CEFR sections from A0 to C1 of three-lesson chapters", () => {
    const o = getOutline("tr", "fa");
    const levels = o.sections.map((s) => s.level);
    expect(levels[0]).toBe("A0");
    expect(levels).toContain("C1");
    for (const u of o.units) expect(u.lessons, u.id).toHaveLength(3);
    expect(o.hasGroups).toBe(false);
  });
  it("counts words learned and words quests like English and German", () => {
    expect(questById("d-words10")!.only).toContain("tr");
  });
});

describe("Turkish answers", () => {
  it("lowers İ and I the Turkish way", () => {
    expect(turkishLower("İSTANBUL")).toBe("istanbul");
    expect(turkishLower("IŞIK")).toBe("ışık");
    expect(normAnswer("İstanbul", "tr-TR")).toBe("istanbul");
    expect(normAnswer("İstanbul", "tr-TR")).not.toContain("\u0307");
    expect(foldTurkish("çğıöşü")).toBe("cgiosu");
  });
  it("accepts c g i o s u for ç ğ ı ö ş ü, and any case, in the Turkish course", () => {
    useStore.getState().setCourse("tr");
    expect(isCorrect(fill("çiçek"), "cicek")).toBe(true);
    expect(isCorrect(fill("çiçek"), "ÇİÇEK")).toBe(true);
    expect(isCorrect(fill("İstanbul"), "istanbul")).toBe(true);
    expect(isCorrect(fill("İstanbul"), "ISTANBUL")).toBe(true);
    expect(isCorrect(fill("ışık"), "IŞIK")).toBe(true);
    expect(isCorrect(fill("ışık"), "isik")).toBe(true);
    expect(isCorrect(fill("öğretmen"), "ogretmen")).toBe(true);
    expect(isCorrect(fill("şehir"), "sehir")).toBe(true);
    expect(isCorrect(fill("Günaydın"), "gunaydin")).toBe(true);
    expect(isCorrect(fill("Ben Kabil'de yaşıyorum.", true), "ben kabilde yasiyorum")).toBe(true);
    expect(isCorrect(fill("elma"), "ekmek")).toBe(false);
    expect(grade(fill("öğretmen"), "ogretmen").almost).toBe(false);
  });
  it("keeps German rules in the German course (no Turkish folding there)", () => {
    useStore.getState().setCourse("de");
    expect(isCorrect(fill("schön"), "schoen")).toBe(true);
    // «schon» is another word: at most a near miss in German (one letter off), never folded to the same answer.
    expect(grade(fill("schön"), "schon")).toEqual({ correct: true, almost: true });
    expect(normAnswer("schön", "de-DE")).toBe("schoen");
  });
  it("hears and compares Turkish sentences the same way", () => {
    useStore.getState().setCourse("tr");
    expect(plain("Günaydın, öğretmenim!")).toBe(plain("gunaydin ogretmenim"));
    expect(sameSentence("Istanbul cok guzel", "İstanbul çok güzel.").ok).toBe(true);
  });
  it("knows Turkish abbreviations do not end a sentence", () => {
    expect(oneSentence("Meyve seviyorum, örn. elma.")).toBe(true);
    expect(oneSentence("Merhaba. Nasılsın?")).toBe(false);
  });
});

describe("Turkish words in Dari and Pashto text", () => {
  it("stay in one left-to-right piece, with ç ğ ı İ ö ş ü", () => {
    expect(bidiRuns("«çiçek» یعنی گل").find((r) => r.ltr)?.text).toBe("çiçek");
    expect(bidiRuns("«İstanbul'da yaşıyorum» یعنی در استانبول زندگی می‌کنم").find((r) => r.ltr)?.text).toBe("İstanbul'da yaşıyorum");
    expect(bidiRuns("«ışık» یعنی روشنی").find((r) => r.ltr)?.text).toBe("ışık");
    expect(bidiRuns("«şeker ve ğ» په ترکي").find((r) => r.ltr)?.text).toBe("şeker ve ğ");
  });
});

describe("Turkish interface words", () => {
  it("names Turkish where the English course names English", () => {
    for (const lang of ["fa", "ps"] as const) {
      const tr = uiFor(lang, "tr");
      expect(uiFor(lang, "en")).toBe(UI[lang]);
      const name = LANGUAGE_NAME.tr![lang];
      for (const k of ["arrangeTitle", "listenPh", "speakHint", "altWrite", "altChoose", "voiceTitle"] as const) {
        expect(tr[k], k).toContain(name);
        expect(tr[k], k).not.toContain(LANGUAGE_NAME.en![lang]);
        expect(tr[k], k).not.toContain(LANGUAGE_NAME.de![lang]);
      }
      expect(tr.questText.words("۱۰")).toContain(name);
      expect(tr.learnedWords("۱۰")).toContain(name);
      expect(tr.voiceSample).toMatch(/Türkçe/);
      expect(tr.courses.tr).toEqual(["courseTr", lang === "fa" ? "زبان ترکی" : "ترکي ژبه", expect.any(String)]);
      expect(tr.levelsTr).toHaveLength(tr.levelsEn.length);
      expect(tr.levelQTr("Zahra")).toContain(name);
    }
  });
  it("asks why in Turkish terms: study or work in Türkiye, family, travel, business", () => {
    for (const lang of ["fa", "ps"] as const) {
      const why = UI[lang].whyBy.tr;
      expect(why.q).toContain(LANGUAGE_NAME.tr![lang]);
      expect(why.reasons).toHaveLength(why.replies.length);
      expect(why.reasons.map((r) => r[0])).toEqual(["gradcap", "briefcase", "chat", "globe", "chart"]);
      expect(why.reasons.filter((r) => /ترکیه/.test(r[1])).length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("Turkish placement and certificates", () => {
  const o = getOutline("tr", "fa");
  const a0 = o.sections.filter((s) => s.level === "A0");
  it("starts from A0, and a learner who knows some Turkish starts at A1", () => {
    const skip = a0Items(o);
    expect(skip).toEqual(a0.map((s) => `${FINAL_PREFIX}${s.id}`));
    expect(pathItems(o).some((it) => skip.includes(it.id))).toBe(true);
  });
  it("gives no A0 certificate for passing over A0, but does for A0 really taken", () => {
    const skip = a0Items(o);
    expect(doneTracks(o, skip).some((t) => t.level === "A0")).toBe(false);
    const all = pathItems(o).filter((it) => a0.some((s) => o.sections[it.section]?.id === s.id)).map((it) => it.id);
    expect(doneTracks(o, all).some((t) => t.level === "A0")).toBe(true);
  });
  it("names Turkish tracks in English for certificates", () => {
    expect(courseNameEn("tr")).toBe("Turkish");
    expect(trackNameEn("tr", "B1")).toBe("Turkish B1");
  });
});

describe("no German-only parts in Turkish", () => {
  it("is not a German course: no article drill in its lessons, reviews or practice", async () => {
    const c = await loadCourse("tr", "fa");
    expect(isGermanCourse(c)).toBe(false);
    expect(isTurkishCourse(c)).toBe(true);
    c.units.forEach((u, i) => u.lessons.forEach((l, k) => {
      const steps = lessonExercises(c, l, i, k, { speech: true, speaking: true });
      expect(steps.some((s) => s.kind === "question" && s.id?.includes("#art-")), l).toBe(false);
    }));
    expect([...unitQuestions(c, 0).keys()].some((id) => id.includes("#art-"))).toBe(false);
    for (const l of Object.values(c.lessons)) for (const x of l.concept) expect(x.plural ?? x.article ?? x.pluralOnly).toBeUndefined();
    for (const [id, l] of Object.entries(c.lessons)) expect(articleQuestions(id, l, "fa"), id).toEqual([]);
  });
});

describe("TYS-style practice exams", () => {
  it("one per level A1 to C1, ids tys-…, separate from the Goethe ones", () => {
    const o = getOutline("tr", "fa");
    expect(hasPracticeExams(o)).toBe(true);
    expect(goetheLevels(o)).toEqual(["A1", "A2", "B1", "B2", "C1"].filter((l) => o.sections.some((s) => s.level === l)));
    expect(practiceExamId("B1", "tr")).toBe("tys-b1");
    expect(practiceExamId("B1", "de")).toBe(goetheId("B1"));
    expect(isGoetheId("tys-b1") && levelOfGoetheId("tys-b1") === "B1").toBe(true);
    expect(goetheItem(o, "A1")?.id).toBe("tys-a1");
    expect(hasPracticeExams(getOutline("en", "fa"))).toBe(false);
  });
  it("asks in Turkish («به ترکی»), never in German", async () => {
    const c = await loadCourse("tr", "fa");
    const steps = goetheExam(c, "A1", { speech: true, rand: () => 0.3 });
    expect(steps[0]).toMatchObject({ kind: "part", part: "lesen", index: 1 });
    const prompts = steps.flatMap((s) => (s.kind === "question" ? [s.q.prompt] : []));
    expect(prompts.join(" ")).not.toContain("آلمانی");
    const write = prompts.find((p) => p.includes("بنویس"));
    if (write) expect(write).toContain("ترکی");
  });
  it("is labelled practice for the Türkçe Yeterlik Sınavı (TYS), not official, with Okuma, Dinleme, Yazma", () => {
    for (const lang of ["fa", "ps", "en"] as const) {
      const t = courseStrings(lang, "tr");
      expect(t.goetheNotOfficial).toContain("Türkçe Yeterlik Sınavı (TYS)");
      expect(t.goetheTitle).toContain("TYS");
      expect(`${t.goetheSub} ${t.goetheIntro("A1")}`).not.toMatch(/Goethe/);
      expect(t.parts.lesen[0]).toBe("Okuma");
      expect(t.parts.hoeren[0]).toBe("Dinleme");
      expect(t.parts.schreiben[0]).toBe("Yazma");
    }
    expect(courseStrings("fa", "tr").goetheNotOfficial).toContain("رسمی نیست");
    expect(courseStrings("fa", "de")).toEqual(germanStrings("fa"));
  });
});

describe("Turkish voice and letters", () => {
  it("asks for a Turkish voice like German does, never for English", () => {
    expect(asksForVoice("tr")).toBe(true);
    expect(asksForVoice("de")).toBe(true);
    expect(asksForVoice("en")).toBe(false);
    expect(asksForVoice("code")).toBe(false);
    const t = courseStrings("fa", "tr");
    expect(t.voiceTitle).toContain("ترکی");
    expect(t.voiceAndroid).toContain("Türkçe");
  });
  it("has keys for ç ğ ı İ ö ş ü and their capitals", () => {
    expect([...TURKISH_KEYS]).toEqual(["ç", "ğ", "ı", "İ", "ö", "ş", "ü"]);
    expect([...TURKISH_KEYS_UPPER]).toEqual(["Ç", "Ğ", "I", "İ", "Ö", "Ş", "Ü"]);
    expect(LETTER_KEYS.tr.lang).toBe("tr");
    expect(LETTER_KEYS.en).toBeUndefined();
  });
});
