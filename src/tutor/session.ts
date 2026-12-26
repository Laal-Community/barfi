// Session records on this device: the running session (resumed after a reload or an app restart), the learner's
// tutor settings, the local history of finished sessions (always kept, also for guests and offline), and the plain
// review used when the server's review cannot be had.
import type { ActiveSession, Correction, Level, Review, SessionResult, Turn } from "./types";
import { remainingMs } from "./timer";

const ACTIVE = "barfi-tutor-active";
const HISTORY = "barfi-tutor-history";
const SETTINGS = "barfi-tutor-settings";
const MAX_HISTORY = 30;

const read = <T>(k: string): T | null => { try { const s = localStorage.getItem(k); return s ? (JSON.parse(s) as T) : null; } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or private mode */ } };

export function loadActive(): ActiveSession | null {
  const a = read<ActiveSession>(ACTIVE);
  return a && typeof a.sessionId === "string" && typeof a.deadline === "number" && Array.isArray(a.history) ? a : null;
}
// Owner rule: no chat text is ever saved. The running session is kept for resume without its conversation.
export const saveActive = (a: ActiveSession) => write(ACTIVE, { ...a, history: [], notes: [] });

/** What of a review may be kept: the score, level and the words practised. Nothing the learner or Barfi said
 *  (summary, corrections, praise, next steps) is ever stored, on the device or the server (owner rule). */
export const keepableReview = (r: Review): Review => ({
  summary: "", wentWell: [], corrections: [], nextPractice: "", score: r.score, suggestedLevel: r.suggestedLevel,
  vocab: r.vocab.map((v) => ({ word: v.word, meaning: v.meaning })), pronunciation: [],
});
export const clearActive = () => { try { localStorage.removeItem(ACTIVE); } catch { /* ignore */ } };
export const ACTIVE_KEY = ACTIVE;

/** What to do with a saved session when the screen opens. */
export function resumeDecision(a: ActiveSession | null, now = Date.now()): "none" | "resume" | "finish" {
  if (!a) return "none";
  return remainingMs(a.deadline, a.offset, now) > 0 ? "resume" : "finish";
}

export interface TutorSettings { level: Level; rate: number; muted: boolean; handsFree: boolean; keepTranscript: boolean; cloudVoice: boolean; showTranscript: boolean }
export const DEFAULT_SETTINGS: TutorSettings = { level: "beginner", rate: 0.9, muted: false, handsFree: true, keepTranscript: false, cloudVoice: true, showTranscript: false };
export const loadSettings = (): TutorSettings => ({ ...DEFAULT_SETTINGS, ...(read<Partial<TutorSettings>>(SETTINGS) ?? {}) });
export const saveSettings = (s: TutorSettings) => write(SETTINGS, s);
/** Default speaking speed for a level (the learner can change it). */
export const RATE_FOR: Record<Level, number> = { beginner: 0.82, intermediate: 0.92, advanced: 1 };

/** Owner rule: no call results are kept. Erase any saved by older builds. */
export function purgeSaved() {
  try { localStorage.removeItem(HISTORY); localStorage.removeItem("barfi-tutor-results"); localStorage.removeItem("barfi-tutor-pending"); } catch { /* ignore */ }
}
export const loadHistory = (): SessionResult[] => (read<SessionResult[]>(HISTORY) ?? []).filter((r) => r && r.sessionId && r.review);
export function addHistory(r: SessionResult): SessionResult[] {
  r = { ...r, transcript: null, review: keepableReview(r.review) };
  const list = [r, ...loadHistory().filter((x) => x.sessionId !== r.sessionId)].slice(0, MAX_HISTORY);
  write(HISTORY, list);
  return list;
}
export function markSynced(sessionId: string) {
  write(HISTORY, loadHistory().map((r) => (r.sessionId === sessionId ? { ...r, synced: true } : r)));
}

/** Words the learner met recently (for the next session's opening, so they come back). */
export const recentWords = (h: SessionResult[] = loadHistory()) => [...new Set(h.slice(0, 3).flatMap((r) => r.review.vocab.map((v) => v.word)))].slice(0, 8);

/** A plain review from what the session gathered turn by turn (the server's review failed or was out of time). */
export function localReview(a: Pick<ActiveSession, "history" | "notes" | "vocab" | "pronunciation" | "level" | "levelHint">): Review {
  const spoke = a.history.filter((t) => t.role === "learner");
  const words = spoke.reduce((n, t) => n + t.text.split(/\s+/).filter(Boolean).length, 0);
  // effort (how much they spoke) minus a little per correction, kept in a friendly range
  const score = spoke.length ? Math.max(30, Math.min(95, 40 + Math.min(40, words) + spoke.length * 2 - a.notes.length * 4)) : 0;
  return {
    summary: "", wentWell: [], corrections: dedupe(a.notes), vocab: a.vocab.slice(0, 10), pronunciation: a.pronunciation.slice(0, 5),
    nextPractice: "", score, suggestedLevel: a.levelHint ?? a.level,
  };
}
const dedupe = (c: Correction[]) => c.filter((x, i) => c.findIndex((y) => y.said === x.said && y.better === x.better) === i).slice(0, 6);

/** Turn count shown in the result (the learner's lines). */
export const learnerTurns = (h: Turn[]) => h.filter((t) => t.role === "learner").length;
