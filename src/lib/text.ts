// Small text helpers shared across screens.
import { clockToday } from "./clock";
export const fd = (v: string | number) => String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

// Normalise an answer so Persian/Arabic digits, Arabic yeh/kaf, harakat, ZWNJ and extra spaces don't matter.
// Also: Unicode compatibility forms (NFKC), zero-width characters and non-breaking spaces that phone keyboards
// and copy-paste can add, and curly quotes/apostrophes typed by iOS "smart punctuation".
export const norm = (v: unknown) => String(v ?? "").normalize("NFKC").replace(/[\u200b\u200d\u2060\ufeff\u00ad]/g, "")
  .replace(/[’‘ʼ]/g, "'").replace(/[“”„«»]/g, "\"").trim().toLocaleLowerCase()
  .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
  .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
  .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u0652]/g, "")
  .replace(/[\u200c\s]+/g, " ");

/** German letters as they are typed on a keyboard without them: ä → ae, ö → oe, ü → ue, ß → ss (on lower-case text,
 * after norm). Both sides of a comparison are folded, so "Straße", "strasse" and "STRASSE" are the same answer. */
export const foldGerman = (v: string) => v.replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue");

/** Turkish capitals lowered by the Turkish rule before anything else lowers them: İ is the capital of i and I the
 * capital of dotless ı («İstanbul» → «istanbul», «IŞIK» → «ışık»). The default lower case would turn İ into i + a
 * combining dot and I into i. */
export const turkishLower = (v: string) => v.replace(/İ/g, "i").replace(/I/g, "ı").toLocaleLowerCase("tr");
/** Turkish letters as they are typed on a keyboard without them: ç → c, ğ → g, ı → i, ö → o, ş → s, ü → u (on
 * lower-case text). Both sides of a comparison are folded, so «çiçek», «cicek» and «ÇİÇEK» are the same answer. */
export const foldTurkish = (v: string) => v.replace(/\u0307/g, "").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i")
  .replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u");
/** A typed or heard answer ready to compare, for the language being learnt (a speech code such as "tr-TR"): Turkish is
 * lowered by its own rule and its letters folded; every other course folds German ä ö ü ß (lib/text norm first). */
export function normAnswer(v: unknown, lang = "en-US"): string {
  if (/^tr\b/i.test(lang)) return foldTurkish(norm(turkishLower(String(v ?? ""))));
  return foldGerman(norm(v));
}

export function shuffle<T>(a: readonly T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
export const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
/** Today (YYYY-MM-DD) in the learner's time zone, on the server-trusted clock (lib/clock): changing the phone's date doesn't move it. */
export const today = () => clockToday();
export const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
/** A YYYY-MM-DD date `n` days after `day` (local calendar, no time-zone drift). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const x = new Date(y, m - 1, d + n);
  return x.toLocaleDateString("en-CA");
}
/** The Saturday that starts the week of `day` (YYYY-MM-DD): Barfi's week runs Saturday to Friday (lib/week). */
export { weekStart } from "./week";
/** A small, stable hash of a string (for picking quests by date without randomness). */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function weave(src: string, key: string): string {
  const raw = atob(src), k = new TextEncoder().encode(key), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i) ^ k[i % k.length];
  return new TextDecoder().decode(out);
}
