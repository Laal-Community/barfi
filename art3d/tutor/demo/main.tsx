// Preview harness for the tutor's 3D Barfi (not part of the app): ?state=idle|listening|thinking|speaking&mood=...
// &t=<seconds into the demo line> (speaking: the lip sync clock is pinned there, for screenshots). Without `t` the
// line loops on the real clock.
import { createRoot } from "react-dom/client";
import { useMemo, useState } from "react";
import { TutorAvatar, type AvatarState, type Expression } from "../../../src/tutor/stage/TutorAvatar";
import { LipSync } from "../../../src/tutor/lipsync";

const q = new URLSearchParams(location.search);
const LINE = "Hello! I am Barfi. Shall we practise some English today? Tell me about your morning.";
const pinned = q.has("t") ? Number(q.get("t")) : null;

function Demo() {
  const [state, setState] = useState<AvatarState>((q.get("state") as AvatarState) || "speaking");
  const [mood, setMood] = useState<Expression | "">((q.get("mood") as Expression) || "");
  const ls = useMemo(() => {
    const l = new LipSync();
    const t0 = performance.now() / 1000;
    const clock = pinned !== null ? () => pinned : () => ((performance.now() / 1000 - t0) % 6.5);
    l.begin(LINE, 1, clock);
    if (q.get("v")) l.setTimeline([{ t: -10, v: q.get("v") as never }, { t: 100, v: "sil" }]);
    return l;
  }, []);
  return (
    <>
      <div className="av"><TutorAvatar state={state} mood={mood || null} lipsync={state === "speaking" ? ls : null} label="Barfi" /></div>
      <p className="lab">{state}{mood ? ` · ${mood}` : ""}</p>
      {q.has("bare") ? null : <>
        <div className="row">{(["idle", "listening", "thinking", "speaking"] as const).map((s) => <button key={s} className={s === state ? "on" : ""} onClick={() => setState(s)}>{s}</button>)}</div>
        <div className="row">{(["", "happy", "encouraging", "confused", "thinking", "listening", "neutral"] as const).map((m) => <button key={m} className={m === mood ? "on" : ""} onClick={() => setMood(m)}>{m || "auto"}</button>)}</div>
      </>}
    </>
  );
}
createRoot(document.getElementById("app")!).render(<Demo />);
