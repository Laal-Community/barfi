// The German voice prompt (see lib/germanVoice): shown on a German lesson only when this device has no German voice.
// Barfi in 3D (or his still picture where 3D can't run), why the voice is needed, and on Android an Install button
// that opens the phone's own voice download. It closes by itself once the voice is there.
import { useEffect, useRef, useState } from "react";
import { hasGermanVoice, markVoiceInstalled, markVoiceLater, openVoiceInstall, readVoiceState, shouldPromptVoice } from "../lib/germanVoice";
import { isNative } from "../lib/platform";
import { today } from "../lib/text";
import { useDe } from "../i18n/german";
import { Live3D } from "../three/Live3D";
import { mascotImg } from "./ui";
import { useToasts } from "./Celebrate";
import "../german.css";

export function GermanVoicePrompt({ active }: { active: boolean }) {
  const d = useDe();
  const [open, setOpen] = useState(false);
  const toast = useToasts((s) => s.push);
  const shown = useRef(false), live = useRef(true), wasOpen = useRef(false);
  wasOpen.current = open;
  useEffect(() => {
    live.current = true;
    if (!active) return;
    let busy = false;
    const check = async (first: boolean) => {
      if (busy) return;
      busy = true;
      try {
        const found = await hasGermanVoice();
        if (!live.current) return;
        if (found) {
          markVoiceInstalled();
          if (wasOpen.current) { setOpen(false); toast({ kind: "text", icon: "speaker", text: d.voiceReady }); }
          return;
        }
        // Shown at most once per lesson; a check on resume only closes it (above), never opens it again.
        if (first && !shown.current && shouldPromptVoice(found, readVoiceState(), today())) { shown.current = true; setOpen(true); }
      } finally { busy = false; }
    };
    if (readVoiceState().installed) return; // seen installed once: never checked or shown again
    void check(true);
    const again = () => { if (document.visibilityState !== "hidden") void check(false); };
    window.addEventListener("barfi:resume", again);
    window.addEventListener("focus", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      live.current = false;
      window.removeEventListener("barfi:resume", again);
      window.removeEventListener("focus", again);
      document.removeEventListener("visibilitychange", again);
    };
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const native = isNative();
  const later = () => { markVoiceLater(today()); setOpen(false); };
  return (
    <div className="modal de-voice" role="presentation">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="de-voice-title" data-testid="de-voice">
        <Live3D who="barfi" moment="lessonStart" confetti={false} className="de-voice-art" still={<img src={mascotImg("think")} alt="" />} />
        <h3 id="de-voice-title">{d.voiceTitle}</h3>
        <p>{d.voiceWhy}</p>
        {native ? <p>{d.voiceAndroid}</p> : <><p>{d.voiceWeb}</p><ol>{d.voiceWebSteps.map((x) => <li key={x}>{x}</li>)}</ol></>}
        <small>{d.voiceNoBundle}</small>
        {native && <button className="btn primary wide" autoFocus onClick={() => void openVoiceInstall()}>{d.voiceInstall}</button>}
        <button className={`btn wide ${native ? "ghost" : "primary"}`} autoFocus={!native} onClick={later}>{native ? d.voiceLater : d.voiceOk}</button>
      </div>
    </div>
  );
}
