// When to offer a share card or a certificate, and remembering that each one was offered once.
// Streak cards: 7, 14, 30, 50, 100 and 365 days in a row. Unit cards: a unit exam passed for the first time.
// Certificates: a whole track (a course level such as English B1, or a whole sub-course such as Python) finished, i.e.
// every section final in it passed, and only for tracks the certificate rule allows (share/certRules.ts: CEFR levels from
// A2 up and whole sub-courses; never A0, A1, a step or a unit). Everything is read from progress on this device, so it
// works offline.
import { COURSE_IDS, getOutline, isLanguageCourse, partSections, type CourseOutline } from "../content";
import { pathItems, doneChecker, FINAL_PREFIX } from "../lib/path";
import { certEligible } from "./certRules";

export const SHARE_STREAKS = [7, 14, 30, 50, 100, 365] as const;

/** The biggest share milestone crossed when the streak went from `before` to `after` (null if none). */
export function streakShareMilestone(before: number, after: number): number | null {
  return [...SHARE_STREAKS].reverse().find((m) => before < m && after >= m) ?? null;
}
/** Every streak milestone a best streak of `best` days has reached (for the gallery). */
export const reachedStreaks = (best: number) => SHARE_STREAKS.filter((m) => best >= m);

export interface Track { key: string; course: string; level: string; sections: string[]; finals: string[] }

/**
 * A course's tracks: consecutive sections sharing a level ("مقدماتی", "A1", …), or each sub-course of a course made of them. A course without sections is one
 * track that ends with its last unit exam.
 */
export function tracksOf(course: CourseOutline): Track[] {
  const items = pathItems(course);
  if (!course.sections.length || (course.sections.length === 1 && course.sections[0].id === "all")) {
    const last = [...items].reverse().find((it) => it.kind === "exam");
    return last ? [{ key: `${course.id}:all`, course: course.id, level: "", sections: ["all"], finals: [last.id] }] : [];
  }
  const out: Track[] = [];
  course.sections.forEach((sec, i) => {
    const prev = out[out.length - 1];
    // The final exam of a section (multi-section courses), or its last unit exam when the course has one section.
    const final = course.sections.length > 1 ? `${FINAL_PREFIX}${sec.id}` : `exam-${course.units[sec.units[sec.units.length - 1]].id}`;
    // Sub-courses (software engineering) are each a track of their own, named by the sub-course.
    // A language course's sections are sub-courses too (English: its levels and cursive handwriting), but its
    // certificates stay one per level (A0, A1, …), as before; a sub-course with a level of its own gets its own.
    if (sec.requires && !isLanguageCourse(course.id)) { out.push({ key: `${course.id}:${sec.id}`, course: course.id, level: sec.title, sections: [sec.id], finals: [final] }); return; }
    if (prev && i > 0 && course.sections[i - 1].level === sec.level) { prev.sections.push(sec.id); prev.finals.push(final); }
    else out.push({ key: `${course.id}:${sec.id}`, course: course.id, level: sec.level, sections: [sec.id], finals: [final] });
  });
  return out;
}

/** Tracks whose every section final is done. A track from a course's part (English A0) or an A0 track (German A0) also
 * needs at least one of its lessons really taken: learners who start at A1 pass over A0 without earning its certificate. */
export function doneTracks(course: CourseOutline, completed: Iterable<string>): Track[] {
  const list = [...completed];
  const items = pathItems(course), done = doneChecker(items, list), taken = new Set(list);
  const part = new Set([...partSections(course.id), ...course.sections.filter((s) => s.level === "A0").map((s) => s.id)]);
  return tracksOf(course).filter((t) => t.finals.every(done) && (!t.sections.every((s) => part.has(s))
    || items.some((it) => it.kind === "lesson" && taken.has(it.id) && t.sections.includes(course.sections[it.section]?.id))));
}

/** The tracks of a course that give a certificate (share/certRules.ts). */
export const certTracksOf = (course: CourseOutline): Track[] => tracksOf(course).filter(certEligible);
/** Certificates earned: finished tracks that give a certificate (whether unlocked yet or not). */
export const earnedCerts = (course: CourseOutline, completed: Iterable<string>): Track[] => doneTracks(course, completed).filter(certEligible);

/** What a finished run newly earned: certificate tracks that were not done before it and are done after it. */
export function newTracks(course: CourseOutline, before: Iterable<string>, after: Iterable<string>): Track[] {
  const was = new Set(doneTracks(course, before).map((t) => t.key));
  return earnedCerts(course, after).filter((t) => !was.has(t.key));
}

// --- Once only -------------------------------------------------------------------------------------------------
export type MomentKey = `streak:${number}` | `unit:${string}:${string}` | `track:${string}`;
export const streakKey = (days: number): MomentKey => `streak:${days}`;
export const unitKey = (course: string, unitId: string): MomentKey => `unit:${course}:${unitId}`;
export const trackKey = (key: string): MomentKey => `track:${key}`;

export interface CertRecord {
  id: string; day: string; name?: string;
  /** Made before certificates needed invites (share/certRules.ts): stays open without them. */
  kept?: boolean;
  /** The public verification id the server gave it (lib/certVerify.ts), and the name it was registered with. */
  verify?: string; verifyName?: string;
}
export interface ShareState { seen: string[]; certs: Record<string, CertRecord>; rules?: number }
export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export const SHARE_STORAGE_KEY = "barfi-share-moments";
const memory = new Map<string, string>();
const fallback: KV = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) };
const kv = (): KV => { try { return typeof localStorage !== "undefined" ? localStorage : fallback; } catch { return fallback; } };

// The A0 English course ("abc") is now the start of English: its certificate and share keys move to "en".
const fromAbc = (k: string) => k.replace(/^(track:|unit:)?abc:/, (_, pre = "") => `${pre}en:`);
export function readShare(store: KV = kv()): ShareState {
  try {
    const p = JSON.parse(store.getItem(SHARE_STORAGE_KEY) ?? "null") as Partial<ShareState> | null;
    const certs = p?.certs && typeof p.certs === "object" ? p.certs : {};
    return {
      seen: Array.isArray(p?.seen) ? p!.seen.filter((x) => typeof x === "string").map(fromAbc) : [],
      certs: Object.fromEntries(Object.entries(certs).map(([k, v]) => [fromAbc(k), v])),
      ...(typeof p?.rules === "number" ? { rules: p.rules } : {}),
    };
  } catch { return { seen: [], certs: {} }; }
}
const write = (s: ShareState, store: KV) => { try { store.setItem(SHARE_STORAGE_KEY, JSON.stringify(s)); } catch { /* storage full or blocked: offering again is harmless */ } };

/** Keys from `keys` not offered yet. */
export const unseen = (keys: readonly MomentKey[], store: KV = kv()) => { const seen = new Set(readShare(store).seen); return keys.filter((k) => !seen.has(k)); };
/** Remember these moments as offered (each is offered once). */
export function markSeen(keys: readonly MomentKey[], store: KV = kv()) {
  const s = readShare(store);
  const seen = [...new Set([...s.seen, ...keys])].slice(-500);
  write({ ...s, seen }, store);
}

const ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O, 1/I
function randomId(rand: () => number): string {
  const pick = () => ID_ALPHABET[Math.floor(rand() * ID_ALPHABET.length) % ID_ALPHABET.length];
  const block = () => Array.from({ length: 4 }, pick).join("");
  return `BRF-${block()}-${block()}`;
}
const cryptoRand = () => {
  try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 2 ** 32; } catch { return Math.random(); }
};

/** The certificate for a track: made once (with its own id and the day it was earned), then always the same. */
export function certFor(key: string, day: string, store: KV = kv(), rand: () => number = cryptoRand): CertRecord {
  const s = readShare(store);
  const have = s.certs[key];
  if (have?.id && have.day) return have;
  const taken = new Set(Object.values(s.certs).map((c) => c.id));
  let id = randomId(rand);
  for (let i = 0; i < 5 && taken.has(id); i++) id = randomId(rand);
  const rec: CertRecord = { id, day };
  write({ ...s, certs: { ...s.certs, [key]: rec } }, store);
  return rec;
}
/** Remember the certificate's verification id (and the name it was registered with). */
export function setCertVerify(key: string, v: { verify: string; verifyName: string }, store: KV = kv()) {
  const s = readShare(store);
  if (!s.certs[key]) return;
  write({ ...s, certs: { ...s.certs, [key]: { ...s.certs[key], ...v } } }, store);
}
/** Remember the name the learner put on a certificate. */
export function setCertName(key: string, name: string, store: KV = kv()) {
  const s = readShare(store);
  if (!s.certs[key]) return;
  write({ ...s, certs: { ...s.certs, [key]: { ...s.certs[key], name } } }, store);
}

// --- What a finished run offers -------------------------------------------------------------------------------------
export type ShareMoment =
  | { kind: "streak"; days: number }
  | { kind: "unit"; course: CourseOutline["id"]; unit: number; unitId: string }
  | { kind: "track"; course: CourseOutline["id"]; track: string };

export const momentKey = (m: ShareMoment): MomentKey =>
  m.kind === "streak" ? streakKey(m.days) : m.kind === "track" ? trackKey(m.track) : unitKey(m.course, m.unitId);

/**
 * The share moments a passed run earned that were not offered before: a streak milestone, the unit whose exam was
 * passed for the first time, and any track it finished. Certificates come first (the biggest moment).
 */
export function runShareMoments(r: {
  course: CourseOutline; passed: boolean; streakBefore: number; streakAfter: number;
  /** The path item that was played (a unit exam has kind "exam" and no scope). */
  item?: { kind: string; unit: number; scope?: string } | null; firstTime: boolean;
  completedBefore: readonly string[]; completedAfter: readonly string[];
}, store?: KV): ShareMoment[] {
  if (!r.passed) return [];
  const out: ShareMoment[] = newTracks(r.course, r.completedBefore, r.completedAfter).map((t) => ({ kind: "track", course: r.course.id, track: t.key }));
  const days = streakShareMilestone(r.streakBefore, r.streakAfter);
  if (days) out.push({ kind: "streak", days });
  if (r.item?.kind === "exam" && !r.item.scope && r.firstTime) out.push({ kind: "unit", course: r.course.id, unit: r.item.unit, unitId: r.course.units[r.item.unit]?.id ?? String(r.item.unit) });
  const fresh = new Set(unseen(out.map(momentKey), store));
  return out.filter((m) => fresh.has(momentKey(m)));
}

export interface TrackProgress { track: Track; done: number; total: number; finalsLeft: number; complete: boolean }
/** How far the learner is in each certificate track of a course: units finished (every lesson, review and exam of
 * the unit), out of the track's units, and how many section finals are still to pass. */
export function trackProgress(course: CourseOutline, completed: Iterable<string>): TrackProgress[] {
  const items = pathItems(course), done = doneChecker(items, completed);
  return certTracksOf(course).map((track) => {
    const secs = course.sections.length ? course.sections.filter((s) => track.sections.includes(s.id)) : [{ units: course.units.map((_, i) => i) }];
    const units = secs.flatMap((s) => s.units);
    const finished = units.filter((u) => items.every((it) => it.unit !== u || ("scope" in it && it.scope) || done(it.id))).length;
    const finalsLeft = track.finals.filter((f) => !done(f)).length;
    return { track, done: finished, total: units.length, finalsLeft, complete: finalsLeft === 0 };
  });
}

// --- The certificate rule changed (v2: A2 and up, whole sub-courses, 2 invites) --------------------------------------
export const CERT_RULES_VERSION = 2;
/** Every track key that gives a certificate today, across all courses. */
export function eligibleTrackKeys(): Set<string> {
  return new Set(COURSE_IDS.flatMap((c) => certTracksOf(getOutline(c, "fa")).map((t) => t.key)));
}
/**
 * Once per device, on the first open after the rule changed: certificates of tracks that no longer give one (A0, A1,
 * keys of tracks that are gone) are deleted from this device, with their "offered" marks; the ones still given are
 * kept and marked `kept` (they stay open without invites). Returns the keys it deleted.
 */
export function cleanupCerts(store: KV = kv(), eligible: Set<string> = eligibleTrackKeys()): string[] {
  const s = readShare(store);
  if ((s.rules ?? 1) >= CERT_RULES_VERSION) return [];
  const gone = Object.keys(s.certs).filter((k) => !eligible.has(k));
  const certs = Object.fromEntries(Object.entries(s.certs).filter(([k]) => eligible.has(k)).map(([k, v]) => [k, { ...v, kept: true }]));
  const seen = s.seen.filter((k) => !k.startsWith("track:") || eligible.has(k.slice(6)));
  write({ seen, certs, rules: CERT_RULES_VERSION }, store);
  return gone;
}
/** Track keys of certificates this device kept from before the invite rule. */
export const keptCertKeys = (store: KV = kv()): string[] => Object.entries(readShare(store).certs).filter(([, v]) => v.kept).map(([k]) => k);
