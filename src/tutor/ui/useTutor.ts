// The tutor session controller: drives the state machine (machine.ts) and runs the side effects each phase needs:
// asking the server, speaking with lip sync, listening, the five-minute clock, ending and saving. The same code runs
// on the website and in the Android app; only the services from tutorPlatform() differ.
//
// Voice engine: a "Call Barfi" session uses Gemini Live (realtime native audio, src/tutor/live) when the server can
// mint a token and the device can stream audio; on any Live failure (quota/429, unavailable, timeout, network, mic)
// it switches - mid-call if needed - to the recorded-turn flow (STT -> LLM router -> TTS). Both engines drive the same
// phases, mood and LipSync, so Barfi's 3D avatar looks and moves the same; only the voice changes.
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ACTIVE, initialMachine, reduce, type Phase } from "../machine";
import { LipSync } from "../lipsync";
import { tutorPlatform } from "../platform";
import { lastStamp } from "../conversation";
import { WRAP_UP_MS, offsetFrom, remainingMs } from "../timer";
import {
  ACTIVE_KEY, RATE_FOR, clearActive, learnerTurns, loadActive, loadSettings, localReview,
  purgeSaved, resumeDecision, saveActive, saveSettings, type TutorSettings,
} from "../session";
import type { SpeechStack } from "../speech/select";
import { LIVE_CUES } from "../../../api/_lib/tutor/liveCues";
import { LiveCallError, WebPlayer, fallbackPlan, liveWanted, openLive, type LiveFailKind, type LiveSession } from "../live";
import { createStreamVoice, type Segment, type StreamVoice } from "../speech/stream";
import { SpeechError, type ActiveSession, type HearError, type Level, type Mood, type Review, type SessionResult, type TurnReply, type TutorProblem, type UiLang } from "../types";

/** Longest the reply text waits for Barfi's voice before it is shown anyway (slow network). */
export const REVEAL_MAX_MS = 2500;

/** iOS 17+: let Web Audio play with the ringer switch off, like an <audio> element (no-op elsewhere). */
function playbackSession() {
  try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s && s.type !== "playback") s.type = "playback"; } catch { /* not supported */ }
}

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
  /** Which voice engine runs the call now: Gemini Live, or the recorded-turn flow (also the fallback). */
  engine: "live" | "turns";
  /** Why Live was left for the recorded-turn flow in this call (null = it was not). */
  liveFail: LiveFailKind | null;
  /** Last Live first-audio latency (ms), for QA. */
  liveMs: number | null;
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
  const serverLive = useRef(false);
  const [engine, setEngineState] = useState<TutorView["engine"]>("turns");
  const engineRef = useRef<TutorView["engine"]>("turns");
  const setEngine = (e: TutorView["engine"]) => { engineRef.current = e; setEngineState(e); };
  const [liveFail, setLiveFail] = useState<LiveFailKind | null>(null);
  const [liveMs, setLiveMs] = useState<number | null>(null);
  const live = useRef<LiveSession | null>(null);
  const liveTurns = useRef(0);
  const wrapCued = useRef(false);
  const moodRef = useRef<Mood>("happy");
  moodRef.current = mood;
  const [result, setResult] = useState<SessionResult | null>(null);
  const [saved, setSaved] = useState<TutorView["saved"]>("none");
  const history: SessionResult[] = [];
  useEffect(() => { purgeSaved(); }, []);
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
  /** The streaming cloud voice (Web Audio), made inside the start tap; null where Web Audio or streaming is missing. */
  const streamVoice = useRef<{ voice: StreamVoice; player: WebPlayer } | null>(null);
  /** Shows a reply whose voice has not started yet (called at once if the voice is stopped first). */
  const pendingReveal = useRef<(() => void) | null>(null);
  const closeStream = () => { const sv = streamVoice.current; streamVoice.current = null; if (sv) { sv.voice.stop(); sv.player.close(); } };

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
      serverLive.current = !!st.live;
      const sp = await P.speech({ cloudAvailable: st.tts, preferCloud: settingsRef.current.cloudVoice, token: () => activeRef.current?.token ?? null }).catch(() => null);
      if (!mounted.current) return;
      stack.current = sp;
      sp?.controls.setMuted(settingsRef.current.muted);
      setCaps({ stt: sp?.inputMode === "voice", voice: !!sp && sp.voiceMode !== "none", configured: st.configured, cloud: sp?.voiceMode === "cloud" });
    })();
    const saved = loadActive();
    const d = resumeDecision(saved);
    if (saved && d !== "none") {
      activeRef.current = saved; setActiveState(saved);
      const lastBarfi = [...saved.history].reverse().find((t) => t.role === "barfi");
      if (lastBarfi) setLast({ say: lastBarfi.text, explain: null, correction: null, vocab: [], pronunciation: [], mood: "neutral", levelHint: null });
      dispatch({ type: "RESUME", expired: d === "finish" });
    }
    return () => { mounted.current = false; stopAudio(); closeStream(); };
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
    const reveal = pendingReveal.current;
    pendingReveal.current = null;
    if (reveal) { reveal(); dispatch({ type: "SPEAK_END" }); }
    streamVoice.current?.voice.stop();
    if (live.current) { live.current.close(); live.current = null; setEngine("turns"); }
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
  const speakExplain = async (shown: string, tts: string | null | undefined, lang: UiLang | "en", id: number, onStart?: () => void): Promise<boolean> => {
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
        onStart?.();
      }
      await playing;
      return true;
    } finally { lipsync.end(); URL.revokeObjectURL(url); }
  };

  /** Streams `segments` with the cloud voice. "error" = nothing could be played (the caller tries another voice). */
  const speakStream = async (segments: Segment[], id: number, show: () => void): Promise<"done" | "stopped" | "error"> => {
    const sv = streamVoice.current;
    const segs = segments.filter((x) => x.text.trim() && !noVoiceFor.current.has(x.lang));
    if (!sv || !segs.length) return "error";
    voice.current = sv.voice;
    const r = await sv.voice.speak(segs, { rate: settingsRef.current.rate, onAudible: show });
    r.problems.forEach((p, i) => { if (p === "unavailable") noVoiceFor.current.add(segs[i].lang); });
    if (id !== speakId.current) return "stopped";
    return r.outcome;
  };

  const speak = useCallback(async (text: string, replay = false, explain?: { shown: string; tts?: string | null; lang: UiLang }, reveal?: () => void) => {
    const id = ++speakId.current;
    const s = settingsRef.current;
    // the reply's text (and the speaking face) appear when Barfi's voice is heard, not before; REVEAL_MAX_MS at most
    let shown = false;
    const show = () => {
      if (shown || id !== speakId.current) return;
      shown = true;
      if (pendingReveal.current === show) pendingReveal.current = null;
      reveal?.();
      dispatch({ type: "SPEAK_START" });
    };
    let safety: ReturnType<typeof setTimeout> | null = null;
    if (reveal) { pendingReveal.current = show; safety = setTimeout(show, REVEAL_MAX_MS); } else show();
    let outcome: "done" | "stopped" | "error" = "error";
    const v = stack.current?.voice;
    const explainSeg: Segment | null = explain ? { text: explain.tts || explain.shown, lang: explain.lang } : null;
    const cloudOk = !s.muted && s.cloudVoice && !!text && !!activeRef.current && !noVoiceFor.current.has("en");
    try {
      if (cloudOk && streamVoice.current) {
        // streamed: English and its explanation in one go, the first sound ~0.3 s after the request
        const sv = streamVoice.current.voice;
        outcome = replay && sv.canReplay(text) ? await sv.replay(show) : await speakStream([{ text, lang: "en" }, ...(explainSeg ? [explainSeg] : [])], id, show).catch(() => "error" as const);
      } else if (cloudOk) {
        // no Web Audio: the whole line as one MP3 (older path)
        const ok = await speakExplain(text, null, "en", id, show).catch(() => false);
        if (ok) {
          outcome = "done";
          if (explain && id === speakId.current) await speakExplain(explain.shown, explain.tts, explain.lang, id).catch(() => false);
        }
      }
      if (id !== speakId.current) outcome = "stopped";
      else if (outcome === "done" || outcome === "stopped") { /* spoken by the cloud voice */ }
      else if (!s.muted && v && stack.current?.voiceMode !== "none") {
        voice.current = v;
        const opts = { rate: s.rate, lang: "en-US", lipsync, onStart: show };
        outcome = await (replay ? v.replay(opts) : v.speak(text, opts));
        show();
        if (outcome === "error" && id === speakId.current) setNotice("no-voice");
        if (outcome === "done" && explainSeg && id === speakId.current) {
          if (streamVoice.current) await speakStream([explainSeg], id, () => {}).catch(() => "error");
          else if (explain) await speakExplain(explain.shown, explain.tts, explain.lang, id).catch(() => {});
        }
      } else {
        // muted: the line is on screen; give a moment to read it
        show();
        await new Promise((r) => setTimeout(r, Math.min(4000, 800 + text.length * 25)));
        outcome = "done";
      }
    } finally {
      if (safety) clearTimeout(safety);
      show();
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
    if (live.current && engineRef.current === "live") {
      // Live call: typed words and the explain buttons go into the same voice session
      dispatch({ type: "HEARD" });
      setNotice(null); setPartial(""); setMood("thinking");
      live.current.setMicAllowed(false);
      if (text.trim()) { setActive({ ...a, history: [...a.history, { role: "learner", text: text.trim() }] }); live.current.cue(text.trim()); }
      else if (opts.explainIn) live.current.cue(LIVE_CUES.explain(opts.explainIn));
      return;
    }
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
    const rep = r.value.reply;
    // Barfi keeps his thinking face until his voice starts; the text appears with it
    void speak(rep.say, false, rep.explain ? { shown: rep.explain, tts: rep.explainTts, lang: opts.explainIn ?? lang } : undefined,
      () => { applyReply(rep); dispatch({ type: "REPLY" }); });
  }, [speak, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- listening (only from a tap, or right after Barfi when hands-free and the mic was already allowed)
  const listen = useCallback(async (auto = false) => {
    if (live.current && engineRef.current === "live") {
      if (phaseRef.current === "ready") { live.current.setMicAllowed(true); setNotice(null); dispatch({ type: "LISTEN" }); setMood("neutral"); }
      return;
    }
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

  const stopListening = () => {
    if (live.current && engineRef.current === "live") { live.current.setMicAllowed(false); if (phaseRef.current === "listening") dispatch({ type: "HEARD_NOTHING" }); return; }
    listening.current?.stop();
  };

  // ---- Gemini Live: events -> the same phases, mood and lip sync as the recorded-turn flow
  const addTurns = (turns: { role: "learner" | "barfi"; text: string }[]) => {
    const a = activeRef.current;
    const add = turns.filter((t) => t.text);
    if (a && add.length) setActive({ ...a, history: [...a.history, ...add] });
  };
  const liveEvents = {
    speaking() {
      if (!mounted.current) return;
      if (phaseRef.current === "starting") dispatch({ type: "STARTED" }); else dispatch({ type: "SPEAK_START" });
      setPartial("");
    },
    barfiText(text: string) {
      if (!mounted.current) return;
      setLast({ say: text, explain: null, correction: null, vocab: [], pronunciation: [], mood: moodRef.current, levelHint: null });
    },
    learnerText(text: string) { if (mounted.current) setPartial(text); },
    turnDone(t: { learner: string; barfi: string }) {
      if (!mounted.current) return;
      const a = activeRef.current;
      // a typed line is already in the history; spoken words come from the input transcription
      const typed = a && a.history.length && a.history[a.history.length - 1].role === "learner";
      addTurns([...(typed ? [] : [{ role: "learner" as const, text: t.learner }]), { role: "barfi", text: t.barfi }]);
      liveTurns.current++;
      if (t.barfi) setLast({ say: t.barfi, explain: null, correction: null, vocab: [], pronunciation: [], mood: "happy", levelHint: null });
      setMood(t.learner ? "happy" : moodRef.current);
      dispatch({ type: "SPEAK_END" });
      // the microphone is open again for the learner's turn (as hands-free listening in the recorded-turn flow)
      if (remaining() > 3000) { live.current?.setMicAllowed(true); dispatch({ type: "LISTEN" }); setMood("neutral"); }
    },
    failed(kind: LiveFailKind, pending: { learner: string; barfi: string; barfiSpoke: boolean; started: boolean }) { void fallBack(kind, pending); },
    latency(ms: number) { if (mounted.current) setLiveMs(ms); },
  };

  /** Live failed (any time): carry on with the recorded-turn flow in the same session, same history, same clock. */
  async function fallBack(kind: LiveFailKind, pending: { learner: string; barfi: string; started: boolean }) {
    live.current?.close(); live.current = null;
    setEngine("turns"); setLiveFail(kind);
    lipsync.end(); setPartial("");
    if (!mounted.current) return;
    const ph = phaseRef.current;
    if (ph === "ending" || ph === "review" || ph === "idle" || ph === "error") return;
    const a = activeRef.current;
    if (!a) return;
    if (pending.barfi) addTurns([{ role: "barfi", text: pending.barfi }]);
    let learner = pending.learner;
    if (ph === "thinking") {
      // a typed line went to Live and got no answer: send it again the recorded-turn way
      const lastT = a.history[a.history.length - 1];
      if (lastT?.role === "learner") { learner = lastT.text; setActive({ ...a, history: a.history.slice(0, -1) }); }
    }
    const plan = fallbackPlan({ started: pending.started, spokeTurns: liveTurns.current + (pending.barfi ? 1 : 0), learner });
    if (ph === "speaking") dispatch({ type: "SPEAK_END" });
    if (ph === "listening") dispatch({ type: "HEARD_NOTHING" });
    if (plan.do === "intro") {
      const r = P.api.intro ? await P.api.intro({ token: a.token }) : { ok: false as const, problem: "unavailable" as const };
      if (!mounted.current || !activeRef.current) return;
      if (!r.ok) {
        if (phaseRef.current === "starting") { dispatch({ type: "START_FAILED", problem: r.problem }); setNotice(r.problem); }
        else setNotice(r.problem);
        return;
      }
      refreshOffset(r.value.serverNow);
      const intro = r.value.reply;
      void speak(intro.say, false, undefined, () => { applyReply(intro); if (phaseRef.current === "starting") dispatch({ type: "STARTED" }); });
      return;
    }
    // wait for the phase change to land before the next step reads it
    setTimeout(() => {
      if (!mounted.current) return;
      if (plan.do === "send") void send(plan.text);
      else if (caps.stt && settingsRef.current.handsFree && remaining() > 3000) void listen(false);
    }, 60);
  }

  // ---- start
  const start = useCallback(async (level: Level) => {
    if (loadActive() && resumeDecision(loadActive()) === "resume") { setNotice("other-tab"); return; }
    P.unlockAudio(stack.current); // inside the tap: lets iOS/Safari play Barfi's voice later
    // the streaming cloud voice's Web Audio output is made inside the tap too
    if (!streamVoice.current && P.api.ttsStream) {
      try {
        playbackSession();
        const player = new WebPlayer();
        player.unlock();
        player.setMuted(settingsRef.current.muted);
        const api = P.api;
        const voiceS = createStreamVoice({
          player, lipsync,
          fetch: (piece, signal) => {
            const a = activeRef.current;
            if (!a || !api.ttsStream) return Promise.resolve({ ok: false as const, problem: "error" as const });
            return api.ttsStream({ token: a.token, text: piece.text, rate: piece.lang === "en" ? settingsRef.current.rate : Math.min(1, settingsRef.current.rate), lang: piece.lang }, signal);
          },
        });
        streamVoice.current = { voice: voiceS, player };
      } catch { streamVoice.current = null; }
    }
    // Live audio output is created inside the tap too (iOS keeps a later AudioContext silent)
    let player: WebPlayer | null = null;
    if (liveWanted(serverLive.current)) { try { player = new WebPlayer(); player.unlock(); } catch { player = null; } }
    setSettings({ level, rate: RATE_FOR[level] });
    dispatch({ type: "START" });
    setResult(null); setSaved("none"); setNotice(null); setLast(null); setMood("happy");
    setLiveFail(null); setLiveMs(null); liveTurns.current = 0; wrapCued.current = false;
    const r = await P.api.start({ level, lang, recent: [], ...(player ? { live: true } : {}) });
    if (!mounted.current) { player?.close(); return; }
    if (!r.ok) { player?.close(); dispatch({ type: "START_FAILED", problem: r.problem }); setNotice(r.problem); return; }
    const v = r.value;
    const offset = offsetFrom({ serverNow: v.serverNow, ...lastStamp });
    setActive({ sessionId: v.sessionId, token: v.token, startedAt: v.startedAt, deadline: v.deadline, offset, level, lang, history: [], notes: [], vocab: [], pronunciation: [], levelHint: null });
    if (v.live && player) {
      // Gemini Live: Barfi answers the phone over the realtime voice; "starting" (thinking face) until his voice arrives
      setEngine("live");
      try {
        const s = await openLive(v.live, player, lipsync, liveEvents);
        if (!mounted.current || phaseRef.current !== "starting") { s.close(); return; }
        live.current = s;
        s.setMuted(settingsRef.current.muted);
        await s.start();
      } catch (e) {
        player.close();
        const kind: LiveFailKind = e instanceof LiveCallError ? e.kind : "mic";
        void fallBack(kind, { learner: "", barfi: "", started: false });
      }
      return;
    }
    player?.close();
    if (!v.reply) { void fallBack("unavailable", { learner: "", barfi: "", started: false }); return; }
    if (player) setLiveFail("unavailable"); // Live was asked for but the server could not mint a token
    const intro = v.reply;
    void speak(intro.say, false, undefined, () => { applyReply(intro); dispatch({ type: "STARTED" }); });
  }, [lang, speak]); // eslint-disable-line react-hooks/exhaustive-deps

  const replay = () => { if (phaseRef.current === "ready" && last) void speak(last.say, true); };
  const explain = (inLang: UiLang) => { if (phaseRef.current === "ready" || (live.current && phaseRef.current === "listening")) void send("", { explainIn: inLang }); };
  const endEarly = () => dispatch({ type: "END_EARLY" });
  const reset = () => { dispatch({ type: "RESET" }); setResult(null); setNotice(null); };
  const toggleMute = () => { const muted = !settingsRef.current.muted; setSettings({ muted }); stack.current?.controls.setMuted(muted); live.current?.setMuted(muted); streamVoice.current?.voice.setMuted(muted); if (muted && phaseRef.current === "speaking") { voice.current?.stop(); } };

  // ---- the clock: re-render a few times a second; the time itself is always read from the deadline
  useEffect(() => {
    if (!ACTIVE.has(m.phase)) return;
    const check = () => {
      tick((x) => x + 1);
      if (remaining() <= 0) dispatch({ type: "TIME_UP" });
      // Live: tell Barfi once that the call is nearly over (the recorded-turn flow sends secondsLeft each turn)
      else if (live.current && !wrapCued.current && remaining() < WRAP_UP_MS) { wrapCued.current = true; live.current.cue(LIVE_CUES.wrapUp, false); }
    };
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
    closeStream();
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
        transcript: null, synced: false, // nothing of the call is ever saved (owner rule)
      };
      if (!live) return;
      clearActive(); activeRef.current = null;
      setResult(res); setSaved("local");
      dispatch({ type: "REVIEW_READY" });
      // Owner rule: the call's review is shown now, while this screen is open, and never saved (not on the device,
      // not on the server).
      if (review?.suggestedLevel) setSettings({ level: review.suggestedLevel });
    })();
    return () => { live = false; };
  }, [m.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const view: TutorView = {
    phase: m.phase, endReason: m.endReason, active, remaining: remaining(), last, partial, mood, notice, settings, caps,
    result, saved, history, lipsync, wrapUp: ACTIVE.has(m.phase) && remaining() < WRAP_UP_MS,
    engine, liveFail, liveMs,
  };
  return { view, start, listen, stopListening, send, replay, explain, endEarly, reset, toggleMute, setSettings, dismissNotice: () => setNotice(null) };
}
