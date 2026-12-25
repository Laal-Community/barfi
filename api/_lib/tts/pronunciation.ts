// Pronunciation fix-ups applied to text right before it goes to a CLOUD voice (never to the text shown on screen).
// The owner listened to ElevenLabs' Dari/Pashto voice and picked these. Add a rule = add a line to RULES (+ a test).
// Matching is on whole words: a word is a run of letters/marks (Persian, Pashto and Latin script alike).

export type PronLang = "en" | "fa" | "ps";
export interface PronRule {
  /** The word as written. */
  from: string;
  /** What the voice should read. */
  to: string;
  /** Languages the rule applies to. */
  langs: readonly PronLang[];
  note: string;
}

export const RULES: readonly PronRule[] = [
  { from: "زه", to: "زَ", langs: ["ps"], note: "Pashto 'I' (za): the voice read the final ه as a full vowel" },
  { from: "برفی", to: "بَرفی", langs: ["fa", "ps"], note: "Barfi has a short a (barfi), never baarfi" },
  { from: "برفي", to: "بَرفي", langs: ["fa", "ps"], note: "the same name with the Pashto/Arabic ye" },
  // English text keeps "Barfi" as written (the English voices say it right).
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const compiled = RULES.map((r) => ({ ...r, re: new RegExp(`(?<![\\p{L}\\p{M}])${esc(r.from)}(?![\\p{L}\\p{M}])`, "gu") }));

/** The text a cloud voice should read for `lang`. */
export function forSpeech(text: string, lang: PronLang): string {
  let out = text;
  for (const r of compiled) if (r.langs.includes(lang)) out = out.replace(r.re, r.to);
  return out;
}
