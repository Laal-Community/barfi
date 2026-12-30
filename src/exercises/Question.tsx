// Multiple choice, true/false and typed answers (the existing question types of every course).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, Speech, useT, mascotImg, sayCard } from "../components/ui";
import { fd } from "../lib/text";
import { grade } from "../lib/grading";
import { say, speechLang } from "../lib/speech";
import { Feedback, useEnter, type Step, type StepProps } from "./common";
import { Bidi } from "../components/Bidi";
import { tier } from "../lib/haptics";
import { isTyping, optionForKey } from "../lib/keys";
import { DeText, useGerman } from "../components/DeText";
import { UmlautKeys, useLetterKeys } from "../components/UmlautKeys";
import { hasRtl } from "../lib/bidi";
import { useDe } from "../i18n/german";
import { useStore } from "../store";
import { usesLaal, laalHintSeen, markLaalHintSeen, relayoutLaal } from "../lib/laal";
import "../laal.css";

/** One letter (English, German Ä Ö Ü ß, or Turkish Ç Ğ I İ Ö Ş Ü ç ğ ı ö ş ü), or one picture (an emoji). */
export const BIG_CHOICE = /^(?:[A-Za-zÄÖÜäöüßÇĞİŞçğış]|\p{Extended_Pictographic}[\p{Extended_Pictographic}\uFE0F\u200D]*)$/u;

export function QuestionStep({ step, frame, guide, onAnswer, onNext, broke }: StepProps & { step: Extract<Step, { kind: "question" }> }) {
  const t = useT();
  const german = useGerman();
  const letterKeys = useLetterKeys();
  const de = useDe();
  const q = step.q;
  const [value, setValue] = useState<string | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const [almost, setAlmost] = useState(false);
  // A typed Dari answer is drawn in Laal, which underlines misspelled words (lib/laal.ts); grading is unchanged.
  const language = useStore((s) => s.language);
  const laal = usesLaal(q, language);
  // The first such field on this device explains the red line once.
  const [laalHint] = useState(() => laal && !laalHintSeen());
  useEffect(() => { if (laalHint) markLaalHintSeen(); }, [laalHint]);
  useEffect(() => { if (q.speak) { const id = setTimeout(() => say(q.speak!), 250); return () => clearTimeout(id); } }, [q.speak]);
  const input = useRef<HTMLInputElement>(null);
  // A typed answer is read from the field itself when checking: on iOS the last word can still be composing
  // (predictive text, autocorrect) when the button is tapped, so React state may not have it yet.
  const check = () => {
    const typed = q.type === "fill" && input.current ? input.current.value : value;
    if (typed === null || ok !== null || (q.type === "fill" && !typed.trim())) return;
    if (typed !== value) setValue(typed);
    const r = grade(q, typed); setOk(r.correct); setAlmost(r.almost); onAnswer(r.correct); };
  useEnter(check, ok === null);
  useEffect(() => {
    if ((q.type !== "mcq" && q.type !== "tf") || ok !== null) return;
    const h = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = optionForKey(e.key, q.type === "mcq" ? q.options.length : 2);
      if (k === null) return;
      tier.selection();
      setValue(q.type === "mcq" ? String(k) : k === 0 ? "true" : "false");
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [q, ok]);
  const heading = step.part ? `${de.parts[step.part][0]} · ${de.parts[step.part][1]}` : q.passage ? t.readTitle : q.type === "tf" ? t.trueOrFalse : q.type === "fill" ? t.fillBlank : t.chooseAnswer;
  const answerText = q.type === "mcq" ? q.options[q.answer] : q.type === "tf" ? (q.answer ? t.true : t.false) : q.type === "fill" ? q.answer[0] : q.letter;
  const cls = (v: string) => `choice ${value === v ? "selected" : ""} ${ok !== null && value === v ? (ok ? "right" : "wrong") : ""} ${ok === false && isAnswer(v) ? "reveal" : ""}`;
  const isAnswer = (v: string) => (q.type === "mcq" ? v === String(q.answer) : q.type === "tf" ? v === String(q.answer) : false);
  // Choices that are one letter or one picture (the children's alphabet) are shown as big tiles.
  const big = q.type === "mcq" && q.options.every((o) => BIG_CHOICE.test(o.trim()));
  let control: ReactNode;
  if (q.type === "mcq") control = <div className={`choices${big ? " big" : ""}`}>{q.options.map((o, i) => <button key={i} className={cls(String(i))} style={{ "--d": `${i * 45}ms` } as React.CSSProperties} aria-pressed={value === String(i)} disabled={ok !== null} onClick={() => { tier.selection(); setValue(String(i)); }}><span className="key">{fd(i + 1)}</span><span dir="auto">{german && !hasRtl(o) ? <DeText text={o} /> : <Bidi text={o} />}</span></button>)}</div>;
  else if (q.type === "tf") control = <div className="choices tf">
    <button className={cls("true")} aria-pressed={value === "true"} disabled={ok !== null} onClick={() => { tier.selection(); setValue("true"); }}><span className="tf-ic ok"><Icon name="check" /></span>{t.true}</button>
    <button className={cls("false")} aria-pressed={value === "false"} disabled={ok !== null} onClick={() => { tier.selection(); setValue("false"); }}><span className="tf-ic no"><Icon name="close" /></span>{t.false}</button></div>;
  else control = <>{letterKeys && <UmlautKeys input={input} disabled={ok !== null} onInsert={setValue} />}<input ref={input} className={`answer-input${q.sentence ? " sentence" : ""}${laal ? " laal" : ""} ${ok === null ? "" : ok ? "right" : "wrong"}`} aria-label={t.typeAnswer} type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus dir={q.sentence ? "ltr" : "auto"} placeholder={t.typeAnswer} lang={q.sentence ? speechLang().slice(0, 2) : undefined} disabled={ok !== null} value={value ?? ""} onChange={(e) => { if (laal) relayoutLaal(e.target); setValue(e.target.value); }} onCompositionEnd={(e) => setValue(e.currentTarget.value)} />
    {laalHint && ok === null && <p className="laal-hint" data-testid="laal-hint"><span className="laal-hint-mark" aria-hidden="true" />{t.laalHint}</p>}</>;
  return frame(
    <><p className="kicker">{heading}</p>
      {q.passage && <div className="passage" data-testid="passage">{q.passage.map((line, i) => <span key={i} dir="auto">{line} </span>)}</div>}
      <Speech image={step.exam ? mascotImg("wave") : guide.image} say={q.speak}>
        {q.intro && <small dir="auto"><Bidi text={q.intro} /></small>}<strong className="q"><Bidi text={q.prompt} /></strong>
      </Speech>
      {q.quote && <p className={`q-quote${big ? " big" : ""}${big && q.speak ? " say-card" : ""}`} dir="auto" data-testid="quote" {...(big && q.speak ? sayCard(q.speak, t.tapToListen) : {})}>{german && !hasRtl(q.quote) ? <DeText text={q.quote} /> : q.quote}</p>}
      {control}</>,
    ok === null ? <button className="btn primary wide big-cta" disabled={value === null || (q.type === "fill" && !value.trim())} onClick={check}>{t.check}</button>
      : <Feedback ok={ok} message={ok ? q.success : answerText} hint={ok ? undefined : q.retry} almost={almost ? answerText : undefined} broke={broke} onNext={onNext} />,
    ok === null ? undefined : { mood: ok ? "good" : "bad" },
  );
}
