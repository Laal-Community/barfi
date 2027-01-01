// A lesson left half way (the app closed, the phone died, out of energy and back home) continues from the same card
// the next time that lesson is opened, within RESUME_HOURS. Only path lessons, reviews and exams (not practice, not the
// timed practice exams). Quitting on purpose or finishing clears it. One saved lesson per device.
import type { Step } from "../exercises/common";

export const RESUME_KEY = "barfi-resume";
export const RESUME_HOURS = 12;

export interface SavedRun<S = unknown> {
  itemId: string; course: string; lang: string; pos: number; steps: Step[]; stats: S; sessionId: string; at: number;
}

const store = (): Storage | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };

export function saveResume<S>(r: Omit<SavedRun<S>, "at">, now = Date.now()) {
  try { store()?.setItem(RESUME_KEY, JSON.stringify({ ...r, at: now })); } catch { /* storage full: nothing to resume */ }
}

export function loadResume<S>(itemId: string, course: string, lang: string, now = Date.now()): SavedRun<S> | null {
  try {
    const raw = store()?.getItem(RESUME_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw) as SavedRun<S>;
    const fresh = typeof r.at === "number" && now - r.at >= 0 && now - r.at < RESUME_HOURS * 3600_000;
    const same = r.itemId === itemId && r.course === course && r.lang === lang;
    const ok = Array.isArray(r.steps) && Number.isInteger(r.pos) && r.pos > 0 && r.pos < r.steps.length && !!r.stats;
    if (fresh && same && ok) return r;
    if (!fresh) clearResume();
    return null;
  } catch { clearResume(); return null; }
}

export function clearResume() {
  try { store()?.removeItem(RESUME_KEY); } catch { /* ignore */ }
}

export const RESUMED_TEXT: Record<string, string> = {
  fa: "از همان‌جایی که ماندی ادامه می‌دهی",
  ps: "له هماغه ځایه دوام ورکوې چې پاتې شوې وې",
  en: "Picking up where you left off",
};
