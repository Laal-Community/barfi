// Laal (public/fonts/laal, from https://github.com/Laal-Community/laal-font): a Dari font that draws a red line under
// a misspelled word and a blue one under Arabic ي or ك. Its rules are in the font itself, so it works offline and the
// text never changes: answer checking (lib/grading) sees exactly what was typed.
// It is used only where a learner types Dari: a typed answer (`fill`) in a Dari lesson that accepts a Dari answer.
// Not in Pashto lessons (Laal's word lists are Dari; it would mark correct Pashto words), not for English, German or
// Turkish answers, not for code.
import type { Lang } from "../content/schema";

/** Letters Pashto has and Dari does not: a word with one of them is Pashto (Laal leaves these out too). */
const PASHTO_ONLY = /[ټډړږښځڅڼۍېګ]/;
/** An Arabic-script letter (the Persian letters included). */
const ARABIC_LETTER = /[\u0621-\u064A\u066E-\u06D3\u06D5\u06FA-\u06FF]/;

/** Whether `text` is Dari: it has Arabic-script letters and none that only Pashto uses. */
export const isDari = (text: string) => ARABIC_LETTER.test(text) && !PASHTO_ONLY.test(text);

type Typed = { type: string; sentence?: boolean; answer?: unknown };

/** Whether a question's typed answer field uses Laal: a Dari lesson, a typed answer, and one accepted answer in Dari. */
export function usesLaal(q: Typed, language: Lang | null | undefined): boolean {
  if ((language ?? "fa") !== "fa" || q.type !== "fill" || q.sentence) return false;
  return Array.isArray(q.answer) && q.answer.some((a) => typeof a === "string" && isDari(a));
}

const HINT_KEY = "barfi-laal-hint";
/** Whether the "red line = spelling mistake" hint has been shown on this device (it is shown once). */
export const laalHintSeen = () => { try { return localStorage.getItem(HINT_KEY) === "1"; } catch { return true; } };
export const markLaalHintSeen = () => { try { localStorage.setItem(HINT_KEY, "1"); } catch { /* private mode */ } };

/**
 * Chrome can keep a word's old line in a text field after an edit (Laal's README). Switching font-feature-settings
 * between two values that draw the same makes it lay the text out again; call it on every input.
 */
export function relayoutLaal(el: HTMLElement) {
  const flip = el.dataset.laalFlip !== "1";
  el.dataset.laalFlip = flip ? "1" : "0";
  el.style.fontFeatureSettings = flip ? '"calt" 1, "kern" 1' : '"calt" 1';
}
