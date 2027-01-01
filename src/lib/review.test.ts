import { afterEach, describe, expect, it } from "vitest";
import { addNote, clearNotes, exportNotes, readNotes, stepShows, useNotesCount, type ReviewNote } from "./review";

const note = (over: Partial<ReviewNote> = {}): ReviewNote => ({
  at: "2027-01-01T10:00:00Z", course: "code", lang: "fa", itemId: "l1", itemKind: "lesson", itemTitle: "T", unitId: "u1",
  lessonFile: "content/courses/code/lessons/l1/fa.json", unitFile: "content/courses/code/units/u1/fa.json",
  card: 3, cards: 10, stepKind: "question", stepId: "q1", shows: "2+2? → 4", note: "wrong answer", ...over,
});
afterEach(() => clearNotes());

describe("admin review notes", () => {
  it("keeps notes on the device and counts them", () => {
    addNote(note()); addNote(note({ card: 4 }));
    expect(readNotes().length).toBe(2);
    expect(useNotesCount.getState().n).toBe(2);
    clearNotes();
    expect(readNotes()).toEqual([]);
    expect(useNotesCount.getState().n).toBe(0);
  });
  it("exports one JSON file listing every file to fix and every note", async () => {
    const { blob, filename } = exportNotes([note(), note({ itemId: "l2", lessonFile: "content/courses/code/lessons/l2/fa.json" })], new Date("2027-01-01T12:00:00Z"));
    expect(filename).toBe("barfi-review-2027-01-01.json");
    const body = JSON.parse(await blob.text());
    expect(body.count).toBe(2);
    expect(body.files).toContain("content/courses/code/lessons/l2/fa.json");
    expect(body.files).toContain("content/courses/code/units/u1/fa.json");
    expect(body.notes[0].note).toBe("wrong answer");
  });
  it("describes a question card with its right answer", () => {
    const s = stepShows({ kind: "question", q: { type: "mcq", prompt: "2+2?", options: ["3", "4"], answer: 1 } } as never);
    expect(s).toBe("2+2? → 4");
  });
});
