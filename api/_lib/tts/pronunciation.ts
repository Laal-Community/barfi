// Pronunciation fix-ups applied to text right before it goes to a CLOUD voice (never to the text shown on screen).
// The owner listened to ElevenLabs' Dari/Pashto voice: a word-final ه that only marks a vowel (Pashto زه، ده، ښه،
// مننه، کله، څه؛ Dari خانه، نامه، بچه، همه) was voiced as /h/, and Barfi's name came out with a long a.
// Rules, in order, per word:
//   1. overrides (pronunciation.json): a whole word -> what the voice reads (برفی -> بَرفی)
//   2. a word in keepFinalHeh keeps its ه (شاه، ماه، کوه، راه، الله، توجه …)
//   3. a word ending in consonant + ه: the ه becomes a zabar on the letter before it (زه -> زَ, خانه -> خانَ);
//      after ا / و / ی / ي / ې the ه is left as written (an /h/ is likely there: راه، کوه، توجیه)
// A word is a run of letters and marks; ZWNJ (خانه‌ها) and punctuation end it. Latin text is never changed.
import data from "./pronunciation.json" with { type: "json" };

export type PronLang = "en" | "fa" | "ps";
interface Table { overrides: Record<string, Record<string, string>>; keepFinalHeh: Record<string, string[]> }
const T = data as unknown as Table;

const ZABAR = "\u064E";
/** Diacritics (harakat, tanwin, shadda, sukun, superscript alef) ignored when looking a word up. */
const MARKS = /[\u064B-\u065F\u0670]/g;
const bare = (w: string) => w.replace(MARKS, "");
const listFor = <T>(o: Record<string, T[]>, lang: PronLang): T[] => [...(o.all ?? []), ...(o[lang] ?? [])];
/** Letters after which a final ه is a real /h/ more often than a vowel marker. */
const VOWEL_LETTERS = new Set(["ا", "آ", "و", "ی", "ي", "ې", "ۍ", "ئ", "ه"]);

export function wordForSpeech(word: string, lang: PronLang): string {
  if (lang === "en" || !/[\u0600-\u06FF]/.test(word)) return word;
  const b = bare(word);
  const over = { ...(T.overrides.all ?? {}), ...(T.overrides[lang] ?? {}) };
  if (over[b]) return over[b];
  if (listFor(T.keepFinalHeh, lang).includes(b)) return word;
  if (/ه\u0654$/.test(word.replace(/[\u064B-\u0653\u0655-\u065F\u0670]/g, ""))) return word; // ezafe (جملهٔ): already read as -ye
  if (b.length >= 2 && b.endsWith("ه")) {
    const before = b[b.length - 2];
    if (!VOWEL_LETTERS.has(before)) {
      // drop the ه (and any marks on it), then put a zabar on the letter before it (once)
      const stem = word.replace(/ه[\u064B-\u065F\u0670]*$/, "").replace(/[\u064B-\u065F\u0670]+$/, "");
      return stem + ZABAR;
    }
  }
  return word;
}

const WORD = /[\p{L}\p{M}]+/gu;
/** The text a cloud voice should read for `lang`. */
export function forSpeech(text: string, lang: PronLang): string {
  if (lang === "en") return text;
  return text.replace(WORD, (w) => wordForSpeech(w, lang));
}
