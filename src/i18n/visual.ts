// Strings added with the visual refresh (trophy shelf, characters on empty and error screens).
// Dari and Pashto (English only as the code's fallback). The Pashto lines await a native speaker's check (listed in
// the pull request). Kept to a minimum on purpose: most of the new screens reuse existing words.
import { useStore } from "../store";

const VISUAL = {
  fa: {
    /** The profile shelf, for screen readers. */
    shelf: "تاقچهٔ جایزه‌ها",
    /** The outfits slot on the shelf (opens the shop). */
    outfits: "لباس‌ها",
  },
  ps: {
    shelf: "د جایزو المارۍ",
    outfits: "جامې",
  },
  en: {
    shelf: "Trophy shelf",
    outfits: "Outfits",
  },
} as const;

export type VisualStrings = (typeof VISUAL)["fa"];
export const visualStrings = (lang: string | null | undefined): VisualStrings => (VISUAL as unknown as Record<string, VisualStrings>)[lang ?? "fa"] ?? VISUAL.fa;
export function useV(): VisualStrings { return visualStrings(useStore((s) => s.language)); }
export { VISUAL };
