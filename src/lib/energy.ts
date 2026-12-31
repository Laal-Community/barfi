// Energy: the learner's fuel for lessons, replacing per-lesson hearts. Pure rules, kept free of React
// and of the store so they can be tested and tuned in one place.
//
// - Full energy is MAX_ENERGY (30). Each answered exercise costs 1; a wrong answer costs 1 more (2 in all).
// - Starting a lesson, review or exam costs LESSON_START_COST (1) on top of its answers (practice is free).
// - Below full, energy comes back by itself: +1 every REGEN_MS (36 minutes), so 0 → 30 takes 18 hours (owner, Dec 2026;
//   it was 12 minutes / 6 hours before). The server's check mirrors it (0021_energy_18h.sql).
//   It is worked out from timestamps on the server-trusted clock (lib/clock), so it refills while the app is closed or
//   offline, but changing the phone's clock refills nothing (the server re-checks it too: 0016_server_time.sql).
// - Combos (every 5 right in a row) give +1, even above full, up to ENERGY_BONUS_CAP (35).
// - Finishing a lesson, review or exam gives a small bonus (never above full).
// - Barfi Super: energy is unlimited while it lasts; nothing is spent (one Super status: store.plusOf / lib/superPlan.ts).
// - Barfi Plus: twice the energy. Full is 60 (2 × MAX_ENERGY), combos up to 65, and it still refills from 0 in the same
//   18 hours (a point every 18 minutes). The store tells this file the boost (setEnergyBoostSource); the server mirrors
//   it (public.barfi_energy_at_boost, 0025_barfi_plus_and_discount_codes.sql). When Plus ends, energy above 35 comes
//   down to the free bonus cap.

import { now as clockNow } from "./clock";

/** Full energy. */
export const MAX_ENERGY = 30;
/** Combo rewards may lift energy above full, up to this. */
export const ENERGY_BONUS_CAP = 35;
/** Time for a full refill from 0, spread evenly over every point. */
export const FULL_REFILL_MS = 18 * 60 * 60 * 1000;
/** One energy comes back every 36 minutes: 30 energy in 18 hours. */
export const REGEN_MS = FULL_REFILL_MS / MAX_ENERGY;
/** Cost of an answered exercise, and the extra cost of a wrong one. */
export const ANSWER_COST = 1;
export const MISTAKE_COST = 1;
/**
 * Cost of starting a lesson / review / exam, paid once when it opens (on top of the answers). One point is enough
 * to make lessons count without punishing a learner who opens a lesson to read: a typical lesson of 8 to 10
 * answers now costs about 10 instead of 9, so a full bar lasts roughly 3 lessons instead of a little more.
 */
export const LESSON_START_COST = 1;
/** Bonus for finishing a lesson / review / exam, and the extra for a perfect one (capped at full). */
export const FINISH_BONUS = 1;
export const PERFECT_BONUS = 2;
/** Every this many right answers in a row gives +1 energy. */
export const ENERGY_COMBO_EVERY = 5;

/** Barfi Plus's energy multiplier. */
export const PLUS_ENERGY_BOOST = 2;
/** The highest energy any plan can hold (Plus with combo bonuses): what a saved copy may contain. */
export const MAX_STORED_ENERGY = ENERGY_BONUS_CAP + MAX_ENERGY * (PLUS_ENERGY_BOOST - 1);
let boostSource: () => number = () => 1;
/** The store registers who decides the boost (Barfi Plus right now → 2, otherwise 1). Tests may set a stub. */
export function setEnergyBoostSource(f: (() => number) | null) { boostSource = f ?? (() => 1); }
/** 1, or 2 while Barfi Plus is active. */
export const energyBoost = () => (boostSource() >= PLUS_ENERGY_BOOST ? PLUS_ENERGY_BOOST : 1);
/** Full energy for the learner's plan right now: 30, or 60 with Barfi Plus. */
export const maxEnergy = () => MAX_ENERGY * energyBoost();
/** Combo bonuses may lift energy up to this: 35, or 65 with Barfi Plus. */
export const bonusCap = () => ENERGY_BONUS_CAP + MAX_ENERGY * (energyBoost() - 1);
/** One point comes back every this many ms: 36 minutes, or 18 with Barfi Plus (full in 18 hours either way). */
export const regenMs = () => FULL_REFILL_MS / maxEnergy();

/** Saved energy: `value` as it was at time `at` (ms since 1970). */
export interface EnergyState { value: number; at: number }

export const fullEnergy = (now = clockNow()): EnergyState => ({ value: maxEnergy(), at: now });

const clean = (e: Partial<EnergyState> | null | undefined, now: number): EnergyState => {
  const value = Number.isFinite(e?.value) ? Math.max(0, Math.min(bonusCap(), Math.floor(e!.value!))) : maxEnergy();
  // A clock that went backwards (or a time from the future) must never mint energy: treat it as "now".
  const at = Number.isFinite(e?.at) && e!.at! <= now ? e!.at! : now;
  return { value, at };
};

/**
 * Energy right now after regeneration. Returns the normalized state: `at` keeps the partial progress
 * toward the next point, so spending never throws away minutes already waited.
 */
export function energyAt(e: Partial<EnergyState> | null | undefined, now = clockNow()): EnergyState {
  const s = clean(e, now), max = maxEnergy(), regen = regenMs();
  if (s.value >= max) return { value: s.value, at: now };
  const gained = Math.floor((now - s.at) / regen);
  if (gained <= 0) return s;
  const value = Math.min(max, s.value + gained);
  return value >= max ? { value, at: now } : { value, at: s.at + gained * regen };
}

/** The current number (convenience). */
export const energyNow = (e: Partial<EnergyState> | null | undefined, now = clockNow()) => energyAt(e, now).value;

/** Milliseconds until the next point comes back (0 when full or above). */
export function msToNext(e: Partial<EnergyState> | null | undefined, now = clockNow()): number {
  const s = energyAt(e, now);
  return s.value >= maxEnergy() ? 0 : regenMs() - (now - s.at);
}

/** Milliseconds until energy is full again (0 when full or above). */
export function msToFull(e: Partial<EnergyState> | null | undefined, now = clockNow()): number {
  const s = energyAt(e, now);
  if (s.value >= maxEnergy()) return 0;
  return msToNext(s, now) + (maxEnergy() - s.value - 1) * regenMs();
}

/** What an answer costs: 1, or 2 when wrong. Pair matching charges only mistakes (a right match is free). */
export const answerCost = (ok: boolean, opts: { pairMatch?: boolean; tracing?: boolean } = {}) =>
  // Tracing a letter (children's alphabet) is always free: a miss only shows the demo again.
  opts.tracing ? 0 : opts.pairMatch ? (ok ? 0 : MISTAKE_COST) : ANSWER_COST + (ok ? 0 : MISTAKE_COST);

/** Spend energy (never below 0). With Plus, nothing is spent. */
export function spendEnergy(e: Partial<EnergyState> | null | undefined, cost: number, now = clockNow(), plus = false): EnergyState {
  const s = energyAt(e, now);
  if (plus || cost <= 0) return s;
  const value = Math.max(0, s.value - cost);
  // Dropping from full (or above) starts the regeneration clock now; below full the clock keeps running.
  return { value, at: s.value >= maxEnergy() ? now : s.at };
}

/** Add energy, never above `cap` (full for refills and finish bonuses, ENERGY_BONUS_CAP for combos). */
export function gainEnergy(e: Partial<EnergyState> | null | undefined, n: number, now = clockNow(), cap = maxEnergy()): EnergyState {
  const s = energyAt(e, now);
  if (n <= 0 || s.value >= cap) return s;
  const value = Math.min(cap, s.value + n);
  return { value, at: value >= maxEnergy() ? now : s.at };
}

/** Refill to full (keeps any combo bonus above full). */
export const refillEnergy = (e: Partial<EnergyState> | null | undefined, now = clockNow()) => gainEnergy(e, maxEnergy(), now, maxEnergy());

/** True when this right answer earns +1 energy: every multiple of 5 in a row, until the bonus cap. */
export const winsEnergy = (count: number, energy: number) => energy < bonusCap() && count > 0 && count % ENERGY_COMBO_EVERY === 0;

/** Energy for finishing a run: a passed lesson / review / exam gives 1, a perfect one 2 more. Practice gives none. */
export const finishBonus = (r: { passed: boolean; practice: boolean; perfect: boolean }) =>
  !r.passed || r.practice ? 0 : FINISH_BONUS + (r.perfect ? PERFECT_BONUS : 0);

/** Can the next exercise start? It needs at least one energy (or Plus). */
export const canAnswer = (e: Partial<EnergyState> | null | undefined, now = clockNow(), plus = false) => plus || energyNow(e, now) >= ANSWER_COST;

/** Plus is active when its end time is in the future. */
export const plusActive = (plusUntil: number | null | undefined, now = clockNow()) => !!plusUntil && plusUntil > now;

/** "m:ss" (or "h:mm:ss") for a countdown, in Latin digits; the UI converts digits. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
