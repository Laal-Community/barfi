// Shared parts of every exercise: the step types, the Continue button, Enter-to-continue and the feedback footer.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, useT, Art } from "../components/ui";
import { fd, pick } from "../lib/text";
import type { GuideView } from "../guides";
import type { Lesson, Question, UnitFile } from "../content/schema";
import type { Phrase } from "../lib/exercises";
import { noticesBreak } from "../lib/combo";
import { Bidi } from "../components/Bidi";
import { Live3D } from "../three/Live3D";
import type { CodeEx } from "../lib/codeExercises";
import { tier } from "../lib/haptics";

/** The three parts of a Goethe practice exam (lib/goethe). */
export type GoethePart = "lesen" | "hoeren" | "schreiben";

export type Step =
  | { kind: "intro" | "concept"; lesson: Lesson }
  | { kind: "section"; section: Lesson["sections"][number] }
  | { kind: "tryit"; html: string; chapter?: string }
  | { kind: "question"; q: Question; id?: string; exam?: boolean; retry?: boolean; part?: GoethePart }
  | { kind: "part"; part: GoethePart; index: number; count: number }
  | { kind: "match" | "order"; data: UnitFile["review"] }
  | { kind: "pairs"; id: string; pairs: [string, string][] }
  | { kind: "arrange"; id: string; phrase: Phrase; words: string[]; extra: string[] }
  | { kind: "listen"; id: string; phrase: Phrase }
  | { kind: "reorder"; id: string; sentences: string[] }
  | { kind: "speak"; id: string; phrase: Phrase }
  | { kind: "flash"; id: string; front: string; back: string; english?: boolean; concept?: Lesson["concept"][number] }
  | { kind: "code"; ex: CodeEx };

/** Answers that count for combo, energy and accuracy. */
export const isExercise = (s: Step) => !["intro", "concept", "section", "tryit", "part"].includes(s.kind) && !(s.kind === "code" && s.ex.type === "run");

export interface StepProps {
  frame(body: ReactNode, footer: ReactNode, opts?: { mood?: "good" | "bad" }): ReactNode;
  guide: GuideView; speech: boolean; quitting: boolean;
  onAnswer(ok: boolean): void; onNext(): void;
  /** Size of the combo a wrong answer just broke (0 when none), for the feedback footer. */
  broke: number;
}

export function useEnter(fn: () => void, active = true) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); ref.current(); } };
    const id = setTimeout(() => window.addEventListener("keydown", h), 0);
    return () => { clearTimeout(id); window.removeEventListener("keydown", h); };
  }, [active]);
}

export function ContinueButton({ onClick, disabled, danger = false, label }: { onClick(): void; disabled?: boolean; danger?: boolean; label?: string }) {
  const t = useT();
  useEnter(onClick, !disabled);
  return <button className={`btn wide big-cta ${danger ? "danger" : "primary"}`} autoFocus onClick={() => { tier.light(); onClick(); }}>{label ?? t.continue}</button>;
}

/** Energy the last wrong answer cost (0 when none, e.g. practice or Barfi Super), so the feedback can say why. */
export const EnergyLost = createContext(0);

/**
 * The answer's feedback footer, with weight but no alarm. Right: a soft green glow, Barfi gives a small 3D nod and a
 * crisp sound plays (Session). Wrong: a gentle shake, and Barfi shows the right answer in his own bubble with a gentle
 * face; no red wall, and Continue stays the normal button. Sound and haptics follow the learner's settings (Session).
 */
export function Feedback({ ok, message, hint, almost, broke = 0, onNext }: { ok: boolean; message?: ReactNode; hint?: string; almost?: string; broke?: number; onNext(): void }) {
  const t = useT();
  const [praise] = useState(() => pick(t.correct));
  const lost = useContext(EnergyLost);
  const text = (m: ReactNode) => (typeof m === "string" ? <Bidi text={m} /> : m);
  return (
    <div className={`session-foot-inner ${ok ? "good" : "bad"}`}>
      {ok ? (
        <div className="fb" role="status" aria-live="polite">
          <span className="fb-ic pop-in"><Icon name="check" /></span>
          <div><strong>{almost ? t.almostTitle : praise}</strong>
            {almost && <p className="almost">{t.almostHint} <b><Bidi text={almost} /></b></p>}
            {message ? <p>{text(message)}</p> : null}
          </div>
          <Live3D who="barfi" mood="idle" nod={1} confetti={false} className="fb-mascot" />
        </div>
      ) : (
        <div className="fb fb-wrong" role="status" aria-live="polite">
          <Live3D who="barfi" moment="wrong" confetti={false} className="fb-mascot fb-teacher" />
          <div className="fb-say">
            <strong>{t.wrongTitle}</strong>
            {message ? <p className="fb-right"><span className="ans">{text(message)}</span></p> : null}
            <p className="fb-hint">{hint ? <Bidi text={hint} /> : t.wrongHint}</p>
          </div>
        </div>
      )}
      {!ok && (lost > 0 || noticesBreak(broke)) && (
        <div className="fb-extra">
            {lost > 0 && <p className="energy-lost"><span className="energy-lost-ic"><Icon name="bolt" /></span><span aria-hidden="true">−{fd(lost)} </span>{t.energyLost(fd(lost))} {t.energyHint}</p>}
            {noticesBreak(broke) && <p className="combo-broke"><Art name="flame-out" className="art-lead" /><b>{t.comboBroken(fd(broke))}</b> · {t.comboBrokenHint}</p>}
        </div>
      )}
      <ContinueButton onClick={onNext} />
    </div>
  );
}
