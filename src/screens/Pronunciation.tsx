// The English pronunciation lab, opened from the Practice hub (English only): pick a sound, read how to make it,
// listen to word pairs (normal and slow), take a short "which did you hear?" quiz, and say each word with the
// microphone. Data and text: lib/pronunciation.ts. No XP or hearts: it is a place to practise freely.
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang, useT, Art } from "../components/ui";
import { useBack } from "../lib/back";
import { haptic, tier } from "../lib/haptics";
import { canRecognize, canSpeak, hear, say } from "../lib/speech";
import { fd } from "../lib/text";
import { heardWord, quizRounds, PRON_TEXT, PRON_TOPICS, type PronTopic } from "../lib/pronunciation";
import "./pronunciation.css";

export default function Pronunciation({ onBack }: { onBack(): void }) {
  const lang = useLang(), x = PRON_TEXT[lang], t = useT();
  const [open, setOpen] = useState<PronTopic | null>(null);
  useBack(true, () => (open ? setOpen(null) : onBack()));
  if (open) return <Topic topic={open} onBack={() => setOpen(null)} />;
  return (
    <div className="pron">
      <button className="link-btn back-link" onClick={onBack}>‹ {t.practiceTitle}</button>
      <h1 className="page-title"><Art name="speaker" className="art-lead" />{x.title}</h1>
      <p className="page-sub">{x.sub}</p>
      <div className="pron-grid">
        {PRON_TOPICS.map((t) => (
          <button key={t.id} type="button" className="card pron-topic" onClick={() => { tier.selection(); setOpen(t); }}>
            <b dir="ltr">{t.sounds}</b>
            <span>{t.title[lang]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function PlayButtons({ word, slowLabel, playLabel }: { word: string; slowLabel: string; playLabel: string }) {
  return (
    <span className="pron-play">
      <button type="button" className="pron-ic" aria-label={`${playLabel} ${word}`} onClick={() => say(word, "en-US", 0.85)}><Art name="speaker" /></button>
      <button type="button" className="pron-ic slow" aria-label={`${slowLabel} ${word}`} onClick={() => say(word, "en-US", 0.45)}>🐢</button>
    </span>
  );
}

function SayIt({ word, partner }: { word: string; partner?: string }) {
  const lang = useLang(), x = PRON_TEXT[lang];
  const [state, setState] = useState<"idle" | "listening" | "ok" | "no" | "nomic">("idle");
  const [heard, setHeard] = useState("");
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  if (!canRecognize()) return null;
  const start = () => {
    setState("listening"); setHeard("");
    const h = hear("en-US");
    stop.current = h.stop;
    h.result.then((alts) => {
      const r = heardWord(alts, word, partner);
      setHeard(r.ok ? "" : r.other ?? alts[0] ?? "");
      setState(r.ok ? "ok" : "no");
      if (r.ok) haptic.tap();
    }).catch((e: Error) => setState(e.message === "denied" || e.message === "unsupported" ? "nomic" : "idle"));
  };
  return (
    <span className="pron-say">
      <button type="button" className={`pron-ic mic ${state === "listening" ? "on" : ""} ${state}`} aria-label={`${x.say} ${word}`} disabled={state === "listening"} onClick={start}><Art name="mic" /></button>
      {state !== "idle" && (
        <small role="status" aria-live="polite" className={`pron-said ${state}`}>
          {state === "listening" ? x.listening : state === "ok" ? x.good : state === "nomic" ? x.noMic : <>{heard ? x.heard(heard) : ""} {x.tryAgain}</>}
        </small>
      )}
    </span>
  );
}

function Topic({ topic, onBack }: { topic: PronTopic; onBack(): void }) {
  const lang = useLang(), x = PRON_TEXT[lang];
  const [quiz, setQuiz] = useState(false);
  return (
    <div className="pron">
      <button className="link-btn back-link" onClick={onBack}>‹ {x.title}</button>
      <h1 className="page-title">{topic.title[lang]}</h1>
      <p className="pron-sounds" dir="ltr">{topic.sounds}</p>
      <div className="card pron-tip"><strong>{x.how}</strong><p>{topic.tip[lang]}</p></div>
      {!canSpeak() && <p className="hint-line">{x.noMic}</p>}

      {topic.pairs && (
        <>
          <h2 className="section-title">{x.pairs}</h2>
          <ul className="card pron-list">
            {topic.pairs.map(([a, b]) => (
              <li key={a} className="pron-pair">
                {[a, b].map((w, i) => (
                  <div key={w} className="pron-word">
                    <b dir="ltr">{w}</b>
                    <span className="pron-acts"><PlayButtons word={w} playLabel={x.play} slowLabel={x.slow} /><SayIt word={w} partner={i ? a : b} /></span>
                  </div>
                ))}
              </li>
            ))}
          </ul>
          {quiz ? <Quiz topic={topic} onClose={() => setQuiz(false)} />
            : <button type="button" className="btn primary wide pron-quiz-btn" onClick={() => setQuiz(true)}>{x.quiz}</button>}
        </>
      )}

      {topic.words && (
        <>
          <h2 className="section-title">{x.words}</h2>
          <ul className="card pron-list">
            {topic.words.map((w) => (
              <li key={w.text} className="pron-word solo">
                <b dir="ltr">{w.text}</b>
                {w.note && <small dir="ltr" className="pron-note">{w.note}</small>}
                <span className="pron-acts"><PlayButtons word={w.text} playLabel={x.play} slowLabel={x.slow} /><SayIt word={w.text} /></span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Quiz({ topic, onClose }: { topic: PronTopic; onClose(): void }) {
  const lang = useLang(), x = PRON_TEXT[lang];
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => quizRounds(topic), [topic, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<0 | 1 | null>(null);
  const [right, setRight] = useState(0);
  const r = rounds[at];
  const word = r ? r.pair[r.answer] : "";
  useEffect(() => { if (word) { const id = setTimeout(() => say(word, "en-US", 0.8), 250); return () => clearTimeout(id); } }, [word, at]);
  if (!r) {
    return (
      <div className="card pron-quiz done">
        <strong>{x.score(fd(right), fd(rounds.length))}</strong>
        <div className="pron-quiz-actions">
          <button type="button" className="btn primary" onClick={() => { setSeed((n) => n + 1); setAt(0); setRight(0); setPicked(null); }}>{x.again}</button>
          <button type="button" className="btn ghost" onClick={onClose}>{x.back}</button>
        </div>
      </div>
    );
  }
  const pick = (i: 0 | 1) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === r.answer) { setRight((n) => n + 1); haptic.tap(); } else tier.selection();
  };
  return (
    <div className="card pron-quiz">
      <div className="pron-quiz-head"><strong>{x.quiz}</strong><small>{fd(at + 1)} / {fd(rounds.length)}</small></div>
      <p>{x.quizQ}</p>
      <button type="button" className="pron-big-play" onClick={() => say(word, "en-US", 0.8)} aria-label={x.play}><Art name="speaker" /></button>
      <button type="button" className="link-btn" onClick={() => say(word, "en-US", 0.45)}>🐢 {x.slow}</button>
      <div className="pron-choices">
        {r.pair.map((w, i) => (
          <button key={w} type="button" dir="ltr" onClick={() => pick(i as 0 | 1)}
            className={`pron-choice ${picked === null ? "" : i === r.answer ? "right" : picked === i ? "wrong" : ""}`}>{w}</button>
        ))}
      </div>
      {picked !== null && <button type="button" className="btn primary wide" onClick={() => { setAt((n) => n + 1); setPicked(null); }}>{x.next}</button>}
    </div>
  );
}
