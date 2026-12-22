// After a cloud save, the server sends back what it kept (supabase/migrations/0016_server_time.sql). When a changed
// clock tried to grant something (a streak day, energy, a day's quests), the server keeps its own values; this takes
// them onto the device, quietly: no message, the learner simply keeps the state they really had.
import type { SyncedProgress } from "../store";

/** The parts of progress the server checks against its own clock. */
export const SERVER_CHECKED = ["streak", "freezes", "bestStreak", "history", "xp", "today", "daily", "weekly", "energy", "gems", "questsClaimed", "studyLog"] as const;
type Checked = (typeof SERVER_CHECKED)[number];

/** JSON with sorted keys, so two copies of the same value compare equal whatever order their keys came in. */
export function canonical(v: unknown): string {
  if (v === undefined) return "null";
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  return `{${Object.keys(v as object).filter((k) => (v as Record<string, unknown>)[k] !== undefined).sort()
    .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(",")}}`;
}

/**
 * What to change on the device after a save: for each checked part the server changed, its value — but only when the
 * device has not changed that part again since the save was sent (the next save is checked then). Null when the
 * server kept everything as sent (the usual case). Anything that is not a progress object changes nothing.
 */
export function serverCorrections(sent: SyncedProgress, back: unknown, current: SyncedProgress): Partial<SyncedProgress> | null {
  if (!back || typeof back !== "object" || Array.isArray(back)) return null;
  const b = back as Record<string, unknown>;
  const out: Partial<Record<Checked, unknown>> = {};
  for (const k of SERVER_CHECKED) {
    if (!(k in b) && sent[k] === undefined) continue;
    const server = b[k];
    if (server === undefined || canonical(server) === canonical(sent[k])) continue;
    if (canonical(current[k]) !== canonical(sent[k])) continue;
    if (!plausible(k, server)) continue;
    out[k] = server;
  }
  return Object.keys(out).length ? (out as Partial<SyncedProgress>) : null;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
/** Only well-formed values are taken (a broken answer must never break the app). */
function plausible(k: Checked, v: unknown): boolean {
  switch (k) {
    case "streak": return isObj(v) && num(v.count) && typeof v.last === "string";
    case "freezes": case "bestStreak": case "xp": case "questsClaimed": return num(v);
    case "today": return isObj(v) && typeof v.date === "string" && num(v.xp);
    case "daily": return isObj(v) && typeof v.date === "string" && Array.isArray(v.quests) && Array.isArray(v.claimed);
    case "weekly": return isObj(v) && typeof v.start === "string" && Array.isArray(v.quests) && Array.isArray(v.claimed);
    case "energy": return isObj(v) && num(v.value) && num(v.at);
    case "gems": return isObj(v) && num(v.earned) && num(v.spent);
    case "history": case "studyLog": return isObj(v);
  }
}
