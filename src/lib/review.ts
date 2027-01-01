// Admin review mode (Jan 2027): an admin opens any lesson from the admin Content tab with no energy and no lock,
// skips through its cards, and on any card taps "⚠ problem" and writes one sentence. The notes stay on this device
// and are shared as one JSON file (which lesson/chapter file, which card, what it shows, the admin's note) to hand to
// the developer to fix. Reviewing never changes the admin's own progress (no XP, no streak, no mistakes list).
import { create } from "zustand";
import type { Step } from "../exercises/common";

export const NOTES_KEY = "barfi-review-notes";

/** A lesson to open in review mode (set by the Content tab, taken by App). */
export const useReview = create<{ pending: string | null; start(itemId: string): void; take(): string | null }>((set, get) => ({
  pending: null,
  start: (itemId) => set({ pending: itemId }),
  take: () => { const p = get().pending; if (p) set({ pending: null }); return p; },
}));

export interface ReviewNote {
  at: string; course: string; lang: string;
  itemId: string; itemKind: string; itemTitle: string; unitId: string;
  /** The files to open: the lesson file, and the chapter file (review, exam and extras live there). */
  lessonFile: string | null; unitFile: string;
  card: number; cards: number; stepKind: string; stepId: string | null;
  /** What the card shows, so the card can be found in the file. */
  shows: string;
  note: string;
}

const store = (): Storage | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };

export function readNotes(): ReviewNote[] {
  try { const v = JSON.parse(store()?.getItem(NOTES_KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function addNote(n: ReviewNote) {
  try { store()?.setItem(NOTES_KEY, JSON.stringify([...readNotes(), n])); } catch { /* storage full */ }
  useNotesCount.setState({ n: readNotes().length });
}
export function clearNotes() {
  try { store()?.removeItem(NOTES_KEY); } catch { /* ignore */ }
  useNotesCount.setState({ n: 0 });
}
export const useNotesCount = create<{ n: number }>(() => ({ n: readNotes().length }));

const clip = (s: string, n = 220) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** A short text of what a card shows (its question, term, sentence or code), to find it again in the file. */
export function stepShows(step: Step | undefined): string {
  if (!step) return "";
  switch (step.kind) {
    case "intro": return clip(`${step.lesson.title} — ${step.lesson.lead}`);
    case "concept": return clip(step.lesson.concept.map((c) => `${c.term}: ${c.meaning}`).join(" | "));
    case "section": return clip(`${step.section.title} — ${step.section.text}`);
    case "tryit": return clip(step.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    case "question": {
      const q = step.q;
      const ans = q.type === "mcq" ? ` → ${q.options[q.answer]}` : q.type === "tf" ? ` → ${q.answer}` : q.type === "fill" ? ` → ${q.answer.join(" / ")}` : "";
      return clip(`${q.prompt}${ans}`);
    }
    case "part": return step.part;
    case "match": case "order": return clip(step.data.title);
    case "pairs": return clip(step.pairs.map(([a, b]) => `${a}=${b}`).join(" | "));
    case "arrange": case "listen": case "speak": return clip(`${step.phrase.text} (${step.phrase.meaning})`);
    case "reorder": return clip(step.sentences.join(" / "));
    case "flash": return clip(`${step.front} → ${step.back}`);
    case "code": return clip(JSON.stringify(step.ex).slice(0, 220));
    default: return "";
  }
}

export const stepIdOf = (step: Step | undefined): string | null => (step && "id" in step && typeof step.id === "string" ? step.id : null);

/** The one file to hand over: every note, grouped facts first, with a short how-to for whoever fixes them. */
export function exportNotes(notes: ReviewNote[], now = new Date()): { blob: Blob; filename: string } {
  const files = [...new Set(notes.flatMap((n) => [n.lessonFile, n.unitFile].filter(Boolean) as string[]))];
  const body = {
    about: "Barfi lesson review notes from the admin review mode. Each note names the lesson file and the chapter file, the card (number of total), what the card shows, and the reviewer's note. Fix the content in these files.",
    exported: now.toISOString(), count: notes.length, files, notes,
  };
  const day = now.toISOString().slice(0, 10);
  return { blob: new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }), filename: `barfi-review-${day}.json` };
}

export const REVIEW_TEXT = {
  fa: { flag: "⚠ مشکل دارد", skip: "بعدی ›", title: "این کارت چه مشکلی دارد؟", placeholder: "یک جمله بنویس (مثلاً: جواب درست اشتباه است)", save: "ذخیره", cancel: "انصراف", saved: "ثبت شد", done: "بازبینی این درس تمام شد", badge: "بازبینی" },
  ps: { flag: "⚠ ستونزه لري", skip: "بل ›", title: "دا کارت څه ستونزه لري؟", placeholder: "یوه جمله ولیکه (لکه: سم ځواب غلط دی)", save: "خوندي کړه", cancel: "پرېږده", saved: "ثبت شو", done: "د دې درس بیاکتنه پای ته ورسېده", badge: "بیاکتنه" },
  en: { flag: "⚠ Problem", skip: "Next ›", title: "What's wrong with this card?", placeholder: "One sentence (e.g. the right answer is wrong)", save: "Save", cancel: "Cancel", saved: "Saved", done: "Review of this lesson finished", badge: "Review" },
} as const;
export const reviewText = (lang: string | null | undefined) => REVIEW_TEXT[lang === "ps" ? "ps" : lang === "en" ? "en" : "fa"];
