// Gemini Live call: PCM helpers, lip sync from the audio, the protocol, the socket wrapper, and the controller's
// switching to the recorded-turn flow on quota / 429 / unavailable / timeout (before and during a call).
import { describe, expect, it, vi } from "vitest";
import { LipSync } from "../lipsync";
import { LiveCall, LiveCallError, type LiveCallLike } from "./call";
import type { MicLike, PlayerLike } from "./audio";
import { LiveLipFeed, PcmVisemer } from "./lip";
import { base64ToFloat, bytesToBase64, base64ToBytes, pcmToBase64, rateOf, toPcm16k } from "./pcm";
import { classifyClose, parseServerMessage, type LiveEvent, type LiveFailKind } from "./protocol";
import { LiveSession, fallbackPlan, FIRST_AUDIO_TIMEOUT_MS } from "./session";
import { LIVE_CALL_CONNECTED } from "../../../api/_lib/tutor/liveCues";

const tone = (n: number, amp: number, freq = 220, rate = 24_000) => Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / rate));
const b64Tone = (ms: number, amp = 0.5) => pcmToBase64(Int16Array.from(tone((24 * ms) | 0, amp), (v) => Math.round(v * 0x7fff)));

describe("pcm", () => {
  it("base64 round trips and matches btoa", () => {
    const bytes = Uint8Array.from([0, 1, 2, 250, 251, 252, 7]);
    expect(bytesToBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
    expect([...base64ToBytes(bytesToBase64(bytes))]).toEqual([...bytes]);
  });
  it("16-bit PCM survives the trip and 48 kHz is down-sampled to 16 kHz", () => {
    const x = Int16Array.from([0, 1000, -1000, 32767, -32768]);
    const back = base64ToFloat(pcmToBase64(x));
    expect(Math.round(back[1] * 0x8000)).toBe(1000);
    expect(Math.round(back[4] * 0x8000)).toBe(-32768);
    expect(toPcm16k(new Float32Array(4800), 48_000).length).toBe(1600);
    expect(rateOf("audio/pcm;rate=24000")).toBe(24_000);
  });
});

describe("lip sync from the Live audio (same LipSync / LipFrame interface)", () => {
  it("silence keeps the mouth shut, voice opens it", () => {
    const v = new PcmVisemer();
    expect(v.keys(new Float32Array(2400), 24_000, 0).map((k) => k.v)).toEqual(["sil"]);
    const keys = v.keys(tone(4800, 0.6), 24_000, 1);
    expect(keys[0].t).toBeCloseTo(1);
    expect(keys.some((k) => k.v !== "sil")).toBe(true);
  });
  it("drives a real LipSync on the playback clock and closes at the end", () => {
    let now = 0;
    const ls = new LipSync();
    const feed = new LiveLipFeed(ls);
    feed.start(() => now);
    feed.push(tone(4800, 0.6), 24_000, 0.1); // 0.1 .. 0.3 s
    now = 0.2;
    expect(ls.speaking).toBe(true);
    expect(ls.frame().open).toBeGreaterThan(0);
    now = 1.2;
    expect(ls.frame().viseme).toBe("sil");
    feed.stop();
    expect(ls.speaking).toBe(false);
  });
});

describe("protocol", () => {
  it("parses setup, audio, both transcriptions and turn end", () => {
    const ev = parseServerMessage(JSON.stringify({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "AAA=" } }] }, outputTranscription: { text: "Hi" }, inputTranscription: { text: "hello" }, turnComplete: true } }));
    expect(ev.map((e) => e.type)).toEqual(["audio", "learnerText", "barfiText", "turnComplete"]);
    expect(parseServerMessage('{"setupComplete":{}}')).toEqual([{ type: "ready" }]);
    expect(parseServerMessage("not json")).toEqual([]);
  });
  it("classifies close codes: 1011 quota/unavailable, 1008 auth/inactivity, ours is not a failure", () => {
    expect(classifyClose(1011, "RESOURCE_EXHAUSTED: quota", false)).toBe("quota");
    expect(classifyClose(1011, "Internal error", false)).toBe("unavailable");
    expect(classifyClose(1011, "DEADLINE_EXCEEDED", false)).toBe("timeout");
    expect(classifyClose(1008, "Session closed due to client inactivity.", false)).toBe("timeout");
    expect(classifyClose(1008, "token expired", false)).toBe("auth");
    expect(classifyClose(1006, "", false)).toBe("network");
    expect(classifyClose(1000, "", true)).toBeNull();
  });
});

// a fake WebSocket the tests drive
class FakeWs {
  static last: FakeWs;
  readyState = 0; binaryType = ""; sent: string[] = [];
  onopen: ((e: unknown) => void) | null = null; onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number; reason: string }) => void) | null = null; onerror: ((e: unknown) => void) | null = null;
  constructor(public url: string) { FakeWs.last = this; }
  send(s: string) { this.sent.push(s); }
  close() { this.readyState = 3; }
  open() { this.readyState = 1; this.onopen?.({}); }
  msg(o: unknown) { this.onmessage?.({ data: JSON.stringify(o) }); }
  shut(code: number, reason = "") { this.readyState = 3; this.onclose?.({ code, reason }); }
}
const grant = { token: "auth_tokens/x", model: "gemini-4-live", url: "wss://example/ws", startBy: 0, expiresAt: 0 };

describe("LiveCall (WebSocket with the ephemeral token)", () => {
  it("connects with access_token, sends setup, resolves on setupComplete", async () => {
    const c = new LiveCall(grant, FakeWs as never, 1000);
    const p = c.connect();
    const ws = FakeWs.last;
    expect(ws.url).toBe("wss://example/ws?access_token=auth_tokens%2Fx");
    ws.open();
    expect(JSON.parse(ws.sent[0])).toEqual({ setup: { model: "models/gemini-4-live" } });
    ws.msg({ setupComplete: {} });
    await expect(p).resolves.toBeUndefined();
  });
  it("rejects with quota when Google closes 1011 RESOURCE_EXHAUSTED before setup", async () => {
    const c = new LiveCall(grant, FakeWs as never, 1000);
    const p = c.connect();
    FakeWs.last.open();
    FakeWs.last.shut(1011, "RESOURCE_EXHAUSTED");
    await expect(p).rejects.toMatchObject({ kind: "quota" });
  });
  it("rejects with timeout when setup is never answered", async () => {
    vi.useFakeTimers();
    const c = new LiveCall(grant, FakeWs as never, 500);
    const p = c.connect();
    FakeWs.last.open();
    vi.advanceTimersByTime(600);
    await expect(p).rejects.toMatchObject({ kind: "timeout" });
    vi.useRealTimers();
  });
  it("reports a mid-call close once, and not after our own close()", async () => {
    const c = new LiveCall(grant, FakeWs as never, 1000);
    const fails: string[] = [];
    c.onFail = (k) => fails.push(k);
    const p = c.connect(); FakeWs.last.open(); FakeWs.last.msg({ setupComplete: {} }); await p;
    FakeWs.last.shut(1011, "429 Too Many Requests");
    FakeWs.last.shut(1011, "again");
    expect(fails).toEqual(["quota"]);
    const c2 = new LiveCall(grant, FakeWs as never, 1000);
    c2.onFail = (k) => fails.push(k);
    const p2 = c2.connect(); FakeWs.last.open(); FakeWs.last.msg({ setupComplete: {} }); await p2;
    c2.close(); FakeWs.last.shut(1000);
    expect(fails).toEqual(["quota"]);
  });
});

// ---- the controller with fakes
function rig(opts: { connect?: () => Promise<void> } = {}) {
  let clock = 0;
  const timers: { f: () => void; at: number; id: number }[] = [];
  let now = 0, nid = 0;
  const call: LiveCallLike & { sent: { text: string; answer: boolean }[]; audio: number; ends: number; closed: boolean } = {
    sent: [], audio: 0, ends: 0, closed: false,
    connect: opts.connect ?? (async () => {}),
    sendAudio() { this.audio++; }, audioEnd() { this.ends++; },
    sendText(text, answer) { this.sent.push({ text, answer }); }, close() { this.closed = true; },
    onEvent: () => {}, onFail: () => {},
  };
  let next = 0;
  const player: PlayerLike & { queued: number; muted: boolean } = {
    queued: 0, muted: false,
    enqueue(x, rate) { const at = Math.max(clock + 0.04, next); next = at + x.length / rate; this.queued++; return at; },
    clock: () => clock, endsAt: () => next, flush() { next = 0; }, setMuted(m) { this.muted = m; }, close() {},
  };
  const mic: MicLike & { enabled: boolean; closed: boolean } = { enabled: false, closed: false, onChunk: () => {}, setEnabled(on) { this.enabled = on; }, close() { this.closed = true; } };
  const ls = new LipSync();
  const events = { speaking: vi.fn(), turnDone: vi.fn(), barfiText: vi.fn(), learnerText: vi.fn(), failed: vi.fn(), latency: vi.fn() };
  const s = new LiveSession({
    call, player, mic, lip: new LiveLipFeed(ls), now: () => now,
    setTimer: (f, ms) => { const id = ++nid; timers.push({ f, at: now + ms, id }); return id; },
    clearTimer: (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
  }, events);
  const advance = (ms: number) => { now += ms; clock += ms / 1000; for (const t of [...timers].sort((a, b) => a.at - b.at)) if (t.at <= now) { timers.splice(timers.indexOf(t), 1); t.f(); } };
  const emit = (e: LiveEvent) => call.onEvent(e);
  return { s, call, player, mic, ls, events, advance, emit, fail: (k: LiveFailKind) => call.onFail(k, "") };
}

describe("LiveSession: same speaking / learner-turn states, mic only on the learner's turn", () => {
  it("Barfi opens the call, speaks with lip sync, then hands the turn to the learner", async () => {
    const r = rig();
    await r.s.start();
    expect(r.call.sent[0]).toEqual({ text: LIVE_CALL_CONNECTED, answer: true });
    r.advance(500);
    r.emit({ type: "audio", data: b64Tone(400), mime: "audio/pcm;rate=24000" });
    expect(r.events.speaking).toHaveBeenCalledTimes(1);
    expect(r.events.latency).toHaveBeenCalledWith(500, "cue");
    expect(r.ls.speaking).toBe(true);
    r.emit({ type: "barfiText", text: "Hello! I'm Barfi." });
    r.emit({ type: "turnComplete" });
    expect(r.events.turnDone).not.toHaveBeenCalled(); // still playing
    r.advance(600);
    expect(r.events.turnDone).toHaveBeenCalledWith({ learner: "", barfi: "Hello! I'm Barfi." });
    expect(r.ls.speaking).toBe(false);
    r.s.setMicAllowed(true);
    expect(r.mic.enabled).toBe(true);
    r.mic.onChunk(new Int16Array(160), 0.1);
    expect(r.call.audio).toBe(1);
    // Barfi's next turn: the microphone goes off while he speaks
    r.emit({ type: "learnerText", text: "I am Ali" });
    r.emit({ type: "audio", data: b64Tone(200), mime: "audio/pcm;rate=24000" });
    expect(r.mic.enabled).toBe(false);
    expect(r.call.ends).toBe(1);
    r.mic.onChunk(new Int16Array(160), 0.1);
    expect(r.call.audio).toBe(1);
  });

  it("quota before the call → start() rejects with quota and everything is closed", async () => {
    const r = rig({ connect: async () => { throw new LiveCallError("quota"); } });
    await expect(r.s.start()).rejects.toMatchObject({ kind: "quota" });
    expect(r.mic.closed).toBe(true);
    expect(r.call.closed).toBe(true);
  });

  it("mid-call 429/unavailable → failed once with the learner's unanswered words", async () => {
    const r = rig();
    await r.s.start();
    r.emit({ type: "audio", data: b64Tone(100), mime: "audio/pcm;rate=24000" });
    r.emit({ type: "turnComplete" }); r.advance(300);
    r.emit({ type: "learnerText", text: "I went to the " }); r.emit({ type: "learnerText", text: "bazaar" });
    r.fail("quota");
    r.fail("unavailable");
    expect(r.events.failed).toHaveBeenCalledTimes(1);
    expect(r.events.failed).toHaveBeenCalledWith("quota", { learner: "I went to the bazaar", barfi: "", barfiSpoke: false, started: true });
    expect(r.mic.closed).toBe(true);
    expect(r.ls.speaking).toBe(false);
  });

  it("no voice within the timeout → failed(timeout)", async () => {
    const r = rig();
    await r.s.start();
    r.advance(FIRST_AUDIO_TIMEOUT_MS + 10);
    expect(r.events.failed).toHaveBeenCalledWith("timeout", expect.objectContaining({ started: true }));
  });

  it("close() ends quietly (time up / ended early)", async () => {
    const r = rig();
    await r.s.start();
    r.s.close();
    r.fail("quota");
    r.advance(FIRST_AUDIO_TIMEOUT_MS + 10);
    expect(r.events.failed).not.toHaveBeenCalled();
    expect(r.s.closed).toBe(true);
  });

  it("mute silences the Live voice only", async () => {
    const r = rig();
    r.s.setMuted(true);
    expect(r.player.muted).toBe(true);
  });
});

describe("fallbackPlan: what the recorded-turn flow does after Live fails", () => {
  it("before Barfi spoke → intro; unanswered words → send them; otherwise → learner's turn", () => {
    expect(fallbackPlan({ started: false, spokeTurns: 0, learner: "" })).toEqual({ do: "intro" });
    expect(fallbackPlan({ started: true, spokeTurns: 0, learner: "" })).toEqual({ do: "intro" });
    expect(fallbackPlan({ started: true, spokeTurns: 2, learner: " I like tea " })).toEqual({ do: "send", text: "I like tea" });
    expect(fallbackPlan({ started: true, spokeTurns: 2, learner: "" })).toEqual({ do: "listen" });
  });
});
