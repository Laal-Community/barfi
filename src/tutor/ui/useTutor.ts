// The tutor session controller: drives the state machine (machine.ts) and runs the side effects each phase needs:
// asking the server, speaking with lip sync, listening, the five-minute clock, ending and saving. The same code runs
// on the website and in the Android app; only the services from tutorPlatform() differ.
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ACTIVE, initialMachine, reduce, type Phase } from "../machine";
import { LipSync } from "../lipsync";
import { tutorPlatform } from "../platform";
import { lastStamp } from "../conversation";
import { WRAP_UP_MS, offsetFrom, remainingMs } from "../timer";
import {
  ACTIVE_KEY, RATE_FOR, addHistory, clearActive, learnerTurns, loadActive, loadHistory, loadSettings, localReview,
  recentWords, resumeDecision, saveActive, saveSettings, type TutorSettings,
} from "../session";
import type { SpeechStack } from "../speech/select";
import { SpeechError, type ActiveSession, type HearError, type Level, type Mood, type Review, type SessionResult, type TurnReply, type TutorProblem, type UiLang } from "../types";

export type Notice = TutorProblem | HearError | "no-stt" | "no-voice" | "interrupted" | "other-tab" | null;

export interface TutorView {
  phase: Phase;
  endReason: string | null;
  active: ActiveSession | null;
  remaining: number;
  /** The last thing Barfi said and its extras (explanation, correction). */
  last: TurnReply | null;
  partial: string;
  mood: Mood;
  notice: Notice;
  settings: TutorSettings;
  caps: { stt: boolean | null; voice: boolean | null; configured: boolean | null; cloud: boolean };
  result: SessionResult | null;
  saved: "none" | "local" | "cloud";
  history: SessionResult[];
  lipsync: LipSync;
  wrapUp: boolean;
}

export function useTutor(lang: UiLang) {
  const P = tutorPlatform();
  const [m, dispatch] = useReducer(reduce, initialMachine);
  const [settings, setSettingsState] = useState<TutorSettings>(loadSettings);
  const [active, setActiveState] = useState<ActiveSession | null>(null);
  const [last, setLast] = useState<TurnReply | null>(null);
  const [partial, setPartial] = useState("");
  const [mood, setMood] = useState<Mood>("happy");
  const [notice, setNotice] = useState<Notice>(null);
  const [caps, setCaps] = useState<TutorView["caps"]>({ stt: null, voice: null, configured: null, cloud: false });
  const [result, setResult] = useState<SessionResult | null>(null);
  const [saved, setSaved] = useState<TutorView["saved"]>("none");
  const [history, setHistory] = useState<SessionResult[]>(() => (P.progress ? [] : loadHistory()));
  const [, tick] = useState(0);

  const lipsync = useRef(new LipSync()).current;
  const activeRef = useRef<ActiveSession | null>(null);
  const phaseRef = useRef<Phase>(m.phase);
  phaseRef.current = m.phase;
  const phaseNow = (): Phase => phaseRef.current;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const listening = useRef<{ stop(): void; abort(): void } | null>(null);
  const voice = useRef<{ stop(): void } | null>(null);
  const speakId = useRef(0);
  const mounted = useRef(true);
  const stack = useRef<SpeechStack | null>(null);

  const setActive = (a: ActiveSession | null) => { activeRef.current = a; setActiveState(a); if (a) saveActive(a); };
  const setSettings = (patch: Partial<TutorSettings>) => setSettingsState((s) => { const n = { ...s, ...patch }; saveSettings(n); return n; });
  const remaining = () => { const a = activeRef.current; return a ? remainingMs(a.deadline, a.offset) : 0; };
  const refreshOffset = (serverNow: number) => {
    const a = activeRef.current;
    if (a && lastStamp.receivedAt) setActive({ ...a, offset: offsetFrom({ serverNow, ...lastStamp }) });
  };

  // ---- capabilities and a saved session
  useEffect(() => {
    mounted.current = true;
    void (async () => {
      const st = await P.api.status();
      const sp = await P.speech({ cloudAvailable: st.tts, preferCloud: settingsRef.current.cloudVoice, token: () => activeRef.current?.token ?? null }).catch(() => null);
      if (!mounted.current) return;
      stack.current = sp;
      sp?.controls.setMuted(settingsRef.current.muted);
      setCaps({ stt: sp?.inputMode === "voice", voice: !!sp && sp.voiceMode !== "none", configured: st.configured, cloud: sp?.voiceMode === "cloud" });
    })();
    if (P.progress) void P.progress.history(10).then((h) => mounted.current && setHistory(h)).catch(() => {});
    const saved = loadActive();
    const d = resumeDecision(saved);
    if (saved && d !== "none") {
      activeRef.current = saved; setActiveState(saved);
      const lastBarfi = [...saved.history].reverse().find((t) => t.role === "barfi");
      if (lastBarfi) setLast({ say: lastBarfi.text, explain: null, correction: null, vocab: [], pronunciation: [], mood: "neutral", levelHint: null });
      dispatch({ type: "RESUME", expired: d === "finish" });
    }
    return () => { mounted.current = false; stopAudio(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- another tab starting a session
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key !== ACTIVE_KEY || !e.newValue) return;
      try { const a = JSON.parse(e.newValue) as ActiveSession; if (a.sessionId !== activeRef.current?.sessionId && !ACTIVE.has(phaseRef.current)) setNotice("other-tab"); } catch { /* ignore */ }
    };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);

  function stopAudio() {
    listening.current?.abort(); listening.current = null;
    voice.current?.stop(); voice.current = null;
    speakId.current++;
    lipsync.end();
    setPartial("");
  }

  // ---- speaking
  /** Barfi reads a Dari/Pashto explanation with the cloud voice (ElevenLabs) when the server has one for that
   *  language; otherwise the explanation stays on screen only (phones rarely have a Dari/Pashto voice). */
  const noVoiceFor = useRef(new Set<string>());
  const speakExplain = async (shown: string, tts: string | null | undefined, lang: UiLang | "en", id: number): Promise<boolean> => {
    const a = activeRef.current, sp = stack.current;
    if (!a || !sp || noVoiceFor.current.has(lang) || settingsRef.current.muted) return false;
    const r = await P.api.tts({ token: a.token, text: tts || shown, rate: Math.min(1, settingsRef.current.rate), lang });
    if (id !== speakId.current || !mounted.current) return true;
    if (!r.ok) { if (r.problem === "unavailable") noVoiceFor.current.add(lang); return false; }
    const bin = atob(r.value.audio);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: r.value.mime }));
    try {
      voice.current = sp.playback;
      const playing = sp.playback.play(url);
      await sp.playback.started();
      if (id === speakId.current) {
        lipsync.begin(tts || shown, 1, () => sp.playback.position());
        if (r.value.visemes?.length) lipsync.setTimeline(r.value.visemes);
        else if (r.value.words?.length) lipsync.setWords(r.value.words);
      }
      await playing;
      return true;
    } finally { lipsync.end(); URL.revokeObjectURL(url); }
  };

  const speak = useCallback(async (text: string, replay = false, explain?: { shown: string; tts?: string | null; lang: UiLang }) => {
    const id = ++speakId.current;
    const s = settingsRef.current;
    dispatch({ type: "SPEAK_START" });
    let outcome: "done" | "stopped" | "error" = "error";
    const v = stack.current?.voice;
    // English: the cloud voice (Aura) first, the device voice only when the cloud has none or fails.
    if (!s.muted && s.cloudVoice && text && activeRef.current && !noVoiceFor.current.has("en")) {
      const ok = await speakExplain(text, null, "en", id).catch(() => false);
      if (ok) {
        outcome = "done";
        if (explain && id === speakId.current) await speakExplain(explain.shown, explain.tts, explain.lang, id).catch(() => false);
      }
    }
    if (outcome === "done") { /* spoken by the cloud voice */ }
    else if (!s.muted && v && stack.current?.voiceMode !== "none") {
      voice.current = v;
      const opts = { rate: s.rate, lang: "en-US", lipsync };
      outcome = await (replay ? v.replay(opts) : v.speak(text, opts));
      if (outcome === "error" && id === speakId.current) setNotice("no-voice");
      if (outcome === "done" && explain && id === speakId.current) await speakExplain(explain.shown, explain.tts, explain.lang, id).catch(() => {});
    } else {
      // muted: the line is on screen; give a moment to read it
      await new Promise((r) => setTimeout(r, Math.min(4000, 800 + text.length * 25)));
      outcome = "done";
    }
    if (id !== speakId.current || !mounted.current) return;
    voice.current = null;
    dispatch({ type: "SPEAK_END" });
    if (outcome === "done" && settingsRef.current.handsFree && caps.stt && remaining() > 3000) {
      const perm = await stack.current?.recognition.permission();
      if (perm === "granted" && id === speakId.current) void listen(true);
    }
  }, [caps.cloud, caps.stt]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyReply = (reply: TurnReply) => {
    const a = activeRef.current;
    if (!a) return;
    setActive({
      ...a,
      history: [...a.history, { role: "barfi", text: reply.say }],
      notes: reply.correction ? [...a.notes, reply.correction] : a.notes,
      vocab: [...a.vocab, ...reply.vocab.filter((v) => !a.vocab.some((x) => x.word.toLowerCase() === v.word.toLowerCase()))],
      pronunciation: [...a.pronunciation, ...reply.pronunciation],
      levelHint: reply.levelHint ?? a.levelHint,
    });
    setLast(reply);
    setMood(reply.mood);
  };

  // ---- one learner line -> Barfi's reply
  const send = useCallback(async (text: string, opts: { confidence?: number | null; alternatives?: string[]; explainIn?: UiLang } = {}) => {
    const a = activeRef.current;
    if (!a || (!text.trim() && !opts.explainIn)) return;
    if (remaining() <= 0) { dispatch({ type: "TIME_UP" }); return; }
    dispatch({ type: "HEARD" });
    setNotice(null); setPartial(""); setMood("thinking");
    const history = a.history;
    if (text.trim()) setActive({ ...a, history: [...history, { role: "learner", text: text.trim() }] });
    const r = await P.api.turn({ token: a.token, history, text: text.trim(), confidence: opts.confidence ?? null, alternatives: opts.alternatives ?? [], explainIn: opts.explainIn ?? null, secondsLeft: remaining() / 1000 });
    if (!mounted.current || phaseRef.current !== "thinking") return; // time ran out meanwhile: the late reply is dropped
    if (!r.ok) {
      if (r.problem === "session-over") { dispatch({ type: "TIME_UP" }); return; }
      setNotice(r.problem); setMood("confused");
      dispatch({ type: "REPLY_FAILED", problem: r.problem });
      return;
    }
    refreshOffset(r.value.serverNow);
    applyReply(r.value.reply);
    dispatch({ type: "REPLY" });
    const rep = r.value.reply;
    void speak(rep.say, false, rep.explain ? { shown: rep.explain, tts: rep.explainTts, lang: opts.explainIn ?? lang } : undefined);
  }, [speak, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- listening (only from a tap, or right after Barfi when hands-free and the mic was already allowed)
  const listen = useCallback(async (auto = false) => {
    if (phaseRef.current !== "ready" && !(auto && phaseRef.current === "speaking")) return;
    if (!caps.stt) { setNotice("no-stt"); return; }
    const rec = stack.current?.recognition;
    if (!rec) { setNotice("no-stt"); return; }
    const perm = await rec.permission();
    if (perm !== "granted") {
      if (auto) return;
      if (perm === "denied" || !(await rec.requestPermission())) { setNotice("denied"); return; }
    }
    if (phaseRef.current !== "ready") return;
    setNotice(null); setPartial("");
    dispatch({ type: "LISTEN" });
    setMood("neutral");
    const l = rec.listen({ lang: "en-US", onPartial: (t) => mounted.current && setPartial(t) });
    listening.current = l;
    try {
      const heard = await l.result;
      if (listening.current !== l) return;
      listening.current = null;
      if (phaseNow() !== "listening") return;
      if (heard?.text) void send(heard.text, { confidence: heard.confidence, alternatives: heard.alternatives });
      else { setNotice("nothing"); dispatch({ type: "HEARD_NOTHING" }); }
    } catch (e) {
      if (listening.current === l) listening.current = null;
      if (phaseNow() !== "listening") return;
      setNotice(e instanceof SpeechError ? e.kind : "other");
      dispatch({ type: "HEARD_NOTHING" });
    }
  }, [caps.stt, send]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopListening = () => listening.current?.stop();

  // ---- start
  const start = useCallback(async (level: Level) => {
    if (loadActive() && resumeDecision(loadActive()) === "resume") { setNotice("other-tab"); return; }
    P.unlockAudio(stack.current); // inside the tap: lets iOS/Safari play Barfi's voice later
    setSettings({ level, rate: RATE_FOR[level] });
    dispatch({ type: "START" });
    setResult(null); setSaved("none"); setNotice(null); setLast(null); setMood("happy");
    const r = await P.api.start({ level, lang, recent: recentWords(history) });
    if (!mounted.current) return;
    if (!r.ok) { dispatch({ type: "START_FAILED", problem: r.problem }); setNotice(r.problem); return; }
    const v = r.value;
    const offset = offsetFrom({ serverNow: v.serverNow, ...lastStamp });
    setActive({ sessionId: v.sessionId, token: v.token, startedAt: v.startedAt, deadline: v.deadline, offset, level, lang, history: [], notes: [], vocab: [], pronunciation: [], levelHint: null });
    void P.progress?.open({ sessionId: v.sessionId, level }).catch(() => null);
    applyReply(v.reply);
    dispatch({ type: "STARTED" });
    void speak(v.reply.say);
  }, [lang, speak]); // eslint-disable-line react-hooks/exhaustive-deps

  const replay = () => { if (phaseRef.current === "ready" && last) void speak(last.say, true); };
  const explain = (inLang: UiLang) => { if (phaseRef.current === "ready") void send("", { explainIn: inLang }); };
  const endEarly = () => dispatch({ type: "END_EARLY" });
  const reset = () => { dispatch({ type: "RESET" }); setResult(null); setNotice(null); };
  const toggleMute = () => { const muted = !settingsRef.current.muted; setSettings({ muted }); stack.current?.controls.setMuted(muted); if (muted && phaseRef.current === "speaking") { voice.current?.stop(); } };

  // ---- the clock: re-render a few times a second; the time itself is always read from the deadline
  useEffect(() => {
    if (!ACTIVE.has(m.phase)) return;
    const check = () => { tick((x) => x + 1); if (remaining() <= 0) dispatch({ type: "TIME_UP" }); };
    const id = setInterval(check, 250);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", check); };
  }, [m.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- background / interruptions: stop the mic and the voice at once; the session clock keeps running
  useEffect(() => {
    const pause = () => {
      if (!ACTIVE.has(phaseRef.current)) return;
      const was = phaseRef.current;
      stopAudio();
      if (was === "listening") dispatch({ type: "HEARD_NOTHING" });
      if (was === "speaking") dispatch({ type: "SPEAK_END" });
      if (was === "listening" || was === "speaking") setNotice("interrupted");
    };
    const vis = () => { if (document.visibilityState === "hidden") pause(); };
    document.addEventListener("visibilitychange", vis);
    const off = P.onInterrupted(pause);
    return () => { document.removeEventListener("visibilitychange", vis); off(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- ending: stop everything, write the review, save
  useEffect(() => {
    if (m.phase !== "ending") return;
    stopAudio();
    const a = activeRef.current;
    if (!a) { dispatch({ type: "REVIEW_READY" }); return; }
    let live = true;
    setMood("happy");
    void (async () => {
      let review: Review | null = null;
      if (learnerTurns(a.history) > 0) {
        const r = await P.api.review({ token: a.token, history: a.history, notes: a.notes });
        if (r.ok) review = r.value.review;
      }
      const status = m.endReason === "early" ? "ended_early" : m.endReason === "interrupted" ? "interrupted" : "completed";
      const res: SessionResult = {
        sessionId: a.sessionId, status, level: a.level, startedAt: a.startedAt,
        endedAt: Math.min(a.deadline, Date.now() + a.offset), turns: learnerTurns(a.history),
        review: review ?? { ...localReview(a), summary: "" },
        transcript: settingsRef.current.keepTranscript ? a.history : null, synced: false,
      };
      if (!live) return;
      clearActive(); activeRef.current = null;
      setResult(res); setSaved("local");
      dispatch({ type: "REVIEW_READY" });
      if (P.progress) {
        // saves on this device at once, and to the learner's account when signed in (retried later when offline)
        const cloud = await P.progress.save(res).catch(() => false);
        if (cloud && live) setSaved("cloud");
        setHistory(await P.progress.history(10).catch(() => [res]));
      } else setHistory(addHistory(res));
      if (review?.suggestedLevel) setSettings({ level: review.suggestedLevel });
    })();
    return () => { live = false; };
  }, [m.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const view: TutorView = {
    phase: m.phase, endReason: m.endReason, active, remaining: remaining(), last, partial, mood, notice, settings, caps,
    result, saved, history, lipsync, wrapUp: ACTIVE.has(m.phase) && remaining() < WRAP_UP_MS,
  };
  return { view, start, listen, stopListening, send, replay, explain, endEarly, reset, toggleMute, setSettings, dismissNotice: () => setNotice(null) };
}
