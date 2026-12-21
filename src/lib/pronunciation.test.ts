import { describe, expect, it } from "vitest";
import { heardWord, quizRounds, PRON_TEXT, PRON_TOPICS } from "./pronunciation";

describe("pronunciation lab", () => {
  it("has a tip in Persian and Pashto for every sound, and pairs or words to practise", () => {
    expect(PRON_TOPICS.length).toBeGreaterThanOrEqual(10);
    for (const t of PRON_TOPICS) {
      expect(t.title.fa && t.title.ps && t.tip.fa && t.tip.ps).toBeTruthy();
      expect((t.pairs?.length ?? 0) + (t.words?.length ?? 0)).toBeGreaterThan(3);
      t.pairs?.forEach(([a, b]) => expect(a).not.toBe(b));
    }
    expect(new Set(PRON_TOPICS.map((t) => t.id)).size).toBe(PRON_TOPICS.length);
    expect(Object.keys(PRON_TEXT.fa).sort()).toEqual(Object.keys(PRON_TEXT.ps).sort());
  });
  it("builds quiz rounds from the topic's pairs only", () => {
    const vw = PRON_TOPICS.find((t) => t.id === "v-w")!;
    let k = 0; const rand = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
    const r = quizRounds(vw, 5, rand);
    expect(r).toHaveLength(5);
    r.forEach((q) => expect(vw.pairs).toContainEqual(q.pair));
    expect(quizRounds(PRON_TOPICS.find((t) => !t.pairs)!)).toEqual([]);
  });
  it("checks what speech recognition heard", () => {
    expect(heardWord(["Sheep", "ship"], "sheep", "ship")).toEqual({ ok: true });
    expect(heardWord(["the west"], "west")).toEqual({ ok: true });
    expect(heardWord(["ship"], "sheep", "ship")).toEqual({ ok: false, other: "ship" });
    expect(heardWord(["shop"], "sheep", "ship")).toEqual({ ok: false });
  });
});
