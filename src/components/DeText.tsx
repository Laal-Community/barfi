// German text with its nouns in their article's colour (der blue, die red, das green, plural like die), each with a
// small marker letter (deR, diE, daS) so the colour is never the only sign. Outside the German course it is plain text.
import { useMemo } from "react";
import { peekCourse } from "../content";
import { useStore } from "../store";
import { colourRuns, conceptGender, isGermanCourse, MARK, nounIndex, type Gender, type NounIndex, type Run } from "../lib/german";
import type { Lesson } from "../content/schema";
import { germanStrings, useDe } from "../i18n/german";
import "../german.css";

/** The nouns of the current course when it is German (null otherwise, or while the course is still loading). */
export function useNouns(): NounIndex | null {
  const id = useStore((s) => s.course), lang = useStore((s) => s.language) ?? "fa";
  const course = peekCourse(id, lang);
  return useMemo(() => (course && isGermanCourse(course) ? nounIndex(course) : null), [course]);
}
/** Whether the learner is in the German course. */
export const useGerman = () => useStore((s) => s.course) === "de";

export function Noun({ text, gender }: { text: string; gender: Gender }) {
  const lang = useStore((s) => s.language);
  return <span className={`de-noun de-${gender}`} data-gender={gender} title={germanStrings(lang).markLabel[gender]}>{text}<sup className="de-mark" aria-hidden="true">{MARK[gender]}</sup></span>;
}

export function Runs({ runs }: { runs: Run[] }) {
  return <>{runs.map((r, i) => (r.gender ? <Noun key={i} text={r.text} gender={r.gender} /> : r.text))}</>;
}

/** A German sentence or word with its nouns coloured (plain text in other courses). */
export function DeText({ text }: { text: string }) {
  const nouns = useNouns();
  const german = useGerman();
  const runs = useMemo(() => (german ? colourRuns(text, nouns) : [{ text }]), [text, nouns, german]);
  return <Runs runs={runs} />;
}

type Concept = Lesson["concept"][number];
/** A concept's term: «der Tisch» in blue, then its plural («die Tische») when the course knows it. */
export function ConceptTerm({ c, german }: { c: Concept; german: boolean }) {
  if (!german) return <>{c.term}</>;
  const g = conceptGender(c);
  return <>{g ? <Noun text={c.term} gender={g} /> : c.term}{c.plural ? <span className="de-plural">, <Noun text={c.plural} gender="pl" /></span> : null}</>;
}

/** The key to the colours, shown above a German lesson's nouns. */
export function ArticleLegend() {
  const d = useDe();
  return <p className="de-legend" data-testid="de-legend"><span className="de-legend-title">{d.legendTitle}:</span>
    {(["m", "f", "n"] as const).map((g) => <Noun key={g} text={d.legend[g]} gender={g} />)}</p>;
}
