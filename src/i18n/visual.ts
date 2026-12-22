// Strings added with the visual refresh (mountain trail, trophy shelf, characters on empty and error screens).
// Dari and Pashto (English only as the code's fallback). The Pashto lines await a native speaker's check (listed in
// the pull request). Kept to a minimum on purpose: most of the new screens reuse existing words.
import { useStore } from "../store";
import { peakFor } from "../three/sky";

const VISUAL = {
  fa: {
    /** "Peak" before a mountain's name, read by screen readers on the summit at the end of a section. */
    peak: "قله",
    /** The Home diorama, for screen readers. */
    homeScene: "برفی در کوهستان",
    /** The profile shelf, for screen readers. */
    shelf: "تاقچهٔ جایزه‌ها",
    /** The outfits slot on the shelf (opens the shop). */
    outfits: "لباس‌ها",
    /** Wrong answer: Barfi shows the right one. */
    rightAnswer: "جواب درست",
  },
  ps: {
    peak: "څوکه",
    homeScene: "برفي په غرونو کې",
    shelf: "د جایزو المارۍ",
    outfits: "جامې",
    rightAnswer: "سم ځواب",
  },
  en: {
    peak: "Peak",
    homeScene: "Barfi in the mountains",
    shelf: "Trophy shelf",
    outfits: "Outfits",
    rightAnswer: "Right answer",
  },
} as const;

export type VisualStrings = (typeof VISUAL)["fa"];
export const visualStrings = (lang: string | null | undefined): VisualStrings => (VISUAL as unknown as Record<string, VisualStrings>)[lang ?? "fa"] ?? VISUAL.fa;
export function useV(): VisualStrings { return visualStrings(useStore((s) => s.language)); }
/** A section's peak name in the learner's language. */
export const peakName = (section: number, lang: string | null | undefined) => { const p = peakFor(section); return lang === "ps" ? p.ps : lang === "en" ? p.en : p.fa; };
export { VISUAL };
