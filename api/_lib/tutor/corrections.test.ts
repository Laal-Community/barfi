// Big mistakes are corrected out loud with one retry; small slips are not (corrections.ts).
import { describe, expect, it } from "vitest";
import { analyse, applyCorrection, isFormSlip, judgeSeverity, speaksBetter, spokenCorrection, spokenParts } from "./corrections";
import type { Correction, TurnReply } from "./contract";

const c = (said: string, better: string, kind: Correction["kind"] = "grammar", severity?: Correction["severity"]): Correction => ({ said, better, why: "دلیل", kind, ...(severity ? { severity } : {}) });
const reply = (correction: Correction | null, say = "Oh, nice! What did you buy there?"): TurnReply => ({ say, explain: null, correction, vocab: [], pronunciation: [], mood: "happy", levelHint: null });
const ctx = { history: [{ role: "barfi" as const, text: "Hi! How old are you?" }], confidence: 0.92, secondsLeft: 200 };

describe("big vs small threshold", () => {
  it.each([
    ["She go to school every day.", "She goes to school every day."], // verb ending
    ["I play football yesterday.", "I played football yesterday."], // tense ending
    ["I live at Kabul.", "I live in Kabul."], // small preposition
    ["I have two book.", "I have two books."], // plural -s
    ["I went to bazaar.", "I went to the bazaar."], // article only (trivial)
    ["i'm happy", "I am happy."], // contraction and capitals (trivial)
    ["He is my friends brother.", "He is my friend's brother."], // apostrophe
    ["Yesterday I goed to Herat.", "Yesterday I went to Herat."], // regularised past of an irregular verb
    ["My sister are a teacher.", "My sister is a teacher."], // be-form agreement
  ])("small slip, no spoken correction: %s → %s", (said, better) => {
    expect(judgeSeverity(c(said, better))).toBe("minor");
  });

  it.each([
    ["I have 15 years.", "I am 15 years old."], // wrong verb + missing word: meaning
    ["I am boring in class.", "I am bored in class."], // changes the meaning (model flags it)
    ["I eat kitchen for dinner.", "I eat chicken for dinner."], // wrong word
    ["I to school every morning.", "I go to school every morning."], // missing verb
    ["Me book read yesterday night.", "I read a book last night."], // broken sentence
  ])("big mistake, spoken correction: %s → %s", (said, better) => {
    const sev = said.startsWith("I am boring") ? "major" : undefined;
    expect(judgeSeverity(c(said, better), sev)).toBe("major");
  });

  it("keeps the model gentle: a 'major' for a tiny slip is downgraded, a 'minor' upgraded only for a really broken line", () => {
    expect(judgeSeverity(c("She go to school.", "She goes to school."), "major")).toBe("minor");
    expect(judgeSeverity(c("I went to bazaar.", "I went to the bazaar."), "major")).toBe("minor");
    expect(judgeSeverity(c("I have 15 years.", "I am 15 years old."), "minor")).toBe("major"); // two real changes
    expect(judgeSeverity(c("I eat kitchen.", "I eat chicken."), "minor")).toBe("minor"); // one change: trust the model
  });

  it("never speaks a pronunciation note as a big mistake (the app only has recognised text)", () => {
    expect(judgeSeverity(c("I tink so.", "I think so.", "pronunciation"), "major")).toBe("minor");
  });

  it("form slips and real changes are told apart", () => {
    expect(isFormSlip("go", "goes")).toBe(true);
    expect(isFormSlip("child", "children")).toBe(true);
    expect(isFormSlip("at", "in")).toBe(true);
    expect(isFormSlip("cat", "car")).toBe(false);
    expect(isFormSlip("kitchen", "chicken")).toBe(false);
    expect(analyse("I to school.", "I go to school.")).toMatchObject({ trivial: false, realChanges: 1 });
    expect(analyse("The book.", "Book")).toMatchObject({ trivial: true });
  });
});

describe("applyCorrection", () => {
  it("a big mistake is corrected out loud: what was wrong, the right form, and a retry", () => {
    const r = applyCorrection(reply(c("I have 15 years.", "I am 15 years old.")), ctx);
    expect(r.retry).toBe(true);
    expect(r.correction?.severity).toBe("major");
    expect(r.mood).toBe("encourage");
    expect(r.say).toMatch(/We don't say "have 15 years"/);
    expect(r.say).toMatch(/"am 15 years old"/);
    expect(r.say).toMatch(/again|once more/i);
    expect(r.say.match(/\?/g)).toHaveLength(1); // still one question
    expect(r.say).not.toMatch(/wrong|mistake|bad/i); // gentle
  });

  it("a small slip keeps Barfi's own line and asks for no retry", () => {
    const r = applyCorrection(reply(c("She go to school.", "She goes to school."), "Oh, she goes every day? What does she study?"), ctx);
    expect(r).toMatchObject({ retry: false, say: "Oh, she goes every day? What does she study?" });
    expect(r.correction?.severity).toBe("minor");
  });

  it("keeps the model's own spoken correction when it already names the right form and invites a retry", () => {
    const say = "Nearly! We say I am 15 years old. Can you say it again?";
    expect(applyCorrection(reply(c("I have 15 years.", "I am 15 years old."), say), ctx)).toMatchObject({ say, retry: true });
  });

  it("never asks for a second retry in a row: models the right form and carries on", () => {
    const history = [...ctx.history, { role: "learner" as const, text: "I have 15 years." }, { role: "barfi" as const, text: "Nearly! We say I am 15 years old. Can you say it again?" }];
    const r = applyCorrection(reply(c("I has 15 year.", "I am 15 years old."), "Great try! What do you like to do after school?"), { ...ctx, history });
    expect(r.retry).toBe(false);
    expect(r.say).toMatch(/^We say "I am 15 years old"\. Great try!/);
  });

  it("no retry while saying goodbye, and none for a line the recogniser was unsure about", () => {
    expect(applyCorrection(reply(c("I have 15 years.", "I am 15 years old.")), { ...ctx, secondsLeft: 30 }).retry).toBe(false);
    const unsure = applyCorrection(reply(c("I have 15 years.", "I am 15 years old.")), { ...ctx, confidence: 0.4 });
    expect(unsure).toMatchObject({ retry: false, say: "Oh, nice! What did you buy there?" });
    expect(unsure.correction?.severity).toBe("minor");
  });

  it("no correction: nothing changes", () => {
    expect(applyCorrection(reply(null), ctx)).toMatchObject({ retry: false, correction: null, say: "Oh, nice! What did you buy there?" });
  });

  it("speaks short fragments, and the whole sentence when the change is long", () => {
    expect(spokenParts(c("I eat kitchen for dinner.", "I eat chicken for dinner."))).toEqual({ wrong: "kitchen", right: "chicken" });
    expect(spokenParts(c("Me book read yesterday night.", "I read a book last night.")).right).toBe("I read a book last night");
    expect(spokenCorrection(c("I eat kitchen.", "I eat chicken."), 0)).toBe('Good try! We don\'t say "kitchen", we say "chicken". Can you try saying it again?');
    expect(speaksBetter("Ah, chicken! Can you say it again?", c("I eat kitchen.", "I eat chicken."))).toBe(true);
    expect(speaksBetter("Ah, nice! What else?", c("I eat kitchen.", "I eat chicken."))).toBe(false);
  });
});
