// Injected into the page before any app code (page.addInitScript). Replaces the browser's speech APIs with
// scripted, deterministic fakes so the tutor's real code paths (src/tutor/speech/web.ts) run in headless Chrome,
// where real speech recognition (Google's servers) and real voices do not exist.
//
//   window.__qa.say("I goes to school")      queue what the "learner" says on the next listen
//   window.__qa.say({ error: "no-speech" })  queue a recognition error instead
//   window.__qa.state()                      { micOn, recStarts, spoken[], boundaries, speaking, liveTracks }
//
// The fake voice fires onstart, one "word" boundary per word (charIndex/charLength like Chrome) spaced by
// __qa.wordMs / rate, then onend. cancel() fires onerror("interrupted") like Chrome. Timers use setTimeout, so
// Playwright's page.clock controls them too.
(() => {
  if (window.__qa) return;
  const qa = {
    queue: [],
    wordMs: 220,
    listenMs: 600,
    micOn: false,
    recStarts: 0,
    spoken: [],
    boundaries: 0,
    speaking: false,
    cancels: 0,
    streams: [],
    noRecognition: false,
    noSynthesis: false,
    say(x) { this.queue.push(x); },
    liveTracks() { return this.streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === "live").length; },
    state() {
      return { micOn: this.micOn, recStarts: this.recStarts, spoken: this.spoken.slice(), boundaries: this.boundaries, speaking: this.speaking, cancels: this.cancels, liveTracks: this.liveTracks(), overlap: this.overlap, raf: this.raf, draws: this.draws };
    },
  };
  window.__qa = qa;
  const cfg = (() => { try { return JSON.parse(localStorage.getItem("__qa_cfg") || "{}"); } catch { return {}; } })();
  Object.assign(qa, cfg);

  // ---- invariants sampled every 50 ms: the microphone must never be on while Barfi speaks
  qa.overlap = 0;
  setInterval(() => { if (qa.micOn && qa.speaking) qa.overlap++; }, 50);

  // ---- rendering counters (perf tests): rAF callbacks and WebGL draw calls
  qa.raf = 0; qa.draws = 0;
  const rafReal = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => rafReal((t) => { qa.raf++; cb(t); });
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    for (const fn of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const real = C.prototype[fn];
      if (real) C.prototype[fn] = function (...a) { qa.draws++; return real.apply(this, a); };
    }
  }
  if (qa.noWebGL) {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/i.test(String(type)) ? null : real.call(this, type, ...a); };
  }
  // ---- page visibility (simulate the app going to the background / screen sleep)
  qa.hidden = false;
  try {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (qa.hidden ? "hidden" : "visible") });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => qa.hidden });
  } catch { /* */ }
  qa.setHidden = (h) => { qa.hidden = !!h; document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event(h ? "pagehide" : "pageshow")); if (h) window.dispatchEvent(new Event("blur")); else window.dispatchEvent(new Event("focus")); };

  // ---- microphone streams (Chrome's fake device supplies a real track; count it so tests can assert it is closed)
  const md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    const real = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => {
      if (qa.denyMic) { const e = new Error("Permission denied"); e.name = "NotAllowedError"; throw e; }
      const s = await real(c); qa.streams.push(s); return s;
    };
  }

  // ---- speech recognition
  class FakeRecognition {
    constructor() { this.lang = "en-US"; this.interimResults = false; this.maxAlternatives = 1; this.continuous = false; this.onresult = null; this.onerror = null; this.onend = null; this.onstart = null; this._t = []; this._live = false; }
    start() {
      if (qa.micOn) { const e = new Error("recognition has already started"); e.name = "InvalidStateError"; throw e; }
      this._live = true; qa.micOn = true; qa.recStarts++;
      const item = qa.denyMic ? { error: "not-allowed" } : qa.queue.length ? qa.queue.shift() : { error: "no-speech" };
      this.onstart && this.onstart();
      const end = () => { if (!this._live) return; this._live = false; qa.micOn = false; this.onend && this.onend(); };
      if (typeof item === "object" && item.error) {
        this._t.push(setTimeout(() => { this.onerror && this.onerror({ error: item.error }); end(); }, qa.listenMs));
        return;
      }
      const text = String(item);
      const half = text.split(" ").slice(0, Math.max(1, Math.ceil(text.split(" ").length / 2))).join(" ");
      const res = (t, isFinal) => { const alt = { transcript: t, confidence: isFinal ? 0.87 : 0 }; const r = [alt, { transcript: t.toLowerCase(), confidence: 0.5 }]; r.isFinal = isFinal; return r; };
      if (this.interimResults) this._t.push(setTimeout(() => { this.onresult && this.onresult({ resultIndex: 0, results: [res(half, false)] }); }, qa.listenMs / 2));
      this._t.push(setTimeout(() => { this.onresult && this.onresult({ resultIndex: 0, results: [res(text, true)] }); }, qa.listenMs));
      this._t.push(setTimeout(end, qa.listenMs + 50));
    }
    stop() { this._t.forEach(clearTimeout); this._t = []; if (this._live) { this._live = false; qa.micOn = false; setTimeout(() => this.onend && this.onend(), 0); } }
    abort() { this._t.forEach(clearTimeout); this._t = []; if (this._live) { this._live = false; qa.micOn = false; this.onerror && this.onerror({ error: "aborted" }); setTimeout(() => this.onend && this.onend(), 0); } }
    addEventListener(type, fn) { this["on" + type] = fn; }
  }
  if (qa.noRecognition) { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; try { Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined, configurable: true }); } catch { /* */ } }
  else { window.SpeechRecognition = FakeRecognition; window.webkitSpeechRecognition = FakeRecognition; }

  // ---- speech synthesis
  const voices = [
    { name: "Google US English", lang: "en-US", localService: false, default: true, voiceURI: "Google US English" },
    { name: "Google UK English Female", lang: "en-GB", localService: false, default: false, voiceURI: "Google UK English Female" },
  ];
  let current = null, timers = [];
  const listeners = {};
  const fire = (u, type, extra) => { const ev = Object.assign({ type, utterance: u, charIndex: 0, charLength: 0, elapsedTime: 0, name: undefined }, extra || {}); try { u["on" + type] && u["on" + type](ev); } catch (e) { console.error(e); } };
  const synth = {
    get speaking() { return qa.speaking; },
    get pending() { return false; },
    get paused() { return false; },
    getVoices: () => voices,
    addEventListener(t, f) { (listeners[t] ||= []).push(f); if (t === "voiceschanged") setTimeout(() => f({}), 0); },
    removeEventListener(t, f) { listeners[t] = (listeners[t] || []).filter((x) => x !== f); },
    onvoiceschanged: null,
    pause() {}, resume() {},
    cancel() {
      timers.forEach(clearTimeout); timers = [];
      if (current) { const u = current; current = null; qa.speaking = false; qa.cancels++; fire(u, "error", { error: "interrupted" }); }
    },
    speak(u) {
      if (current) synth.cancel();
      current = u; qa.speaking = true;
      const text = String(u.text || "");
      // a blank utterance is the "unlock audio inside the tap" trick, not a line
      if (text.trim()) qa.spoken.push(text); else qa.unlocks = (qa.unlocks || 0) + 1;
      const rate = u.rate || 1;
      const step = qa.wordMs / rate;
      timers.push(setTimeout(() => fire(u, "start"), 10));
      const re = /\S+/g; let m, i = 0;
      while ((m = re.exec(text))) {
        const idx = m.index, len = m[0].length, at = 20 + i * step;
        timers.push(setTimeout(() => { qa.boundaries++; fire(u, "boundary", { name: "word", charIndex: idx, charLength: len, elapsedTime: at / 1000 }); }, at));
        i++;
      }
      timers.push(setTimeout(() => { if (current === u) { current = null; qa.speaking = false; fire(u, "end", { charIndex: text.length, elapsedTime: (20 + i * step) / 1000 }); } }, 40 + i * step));
    },
  };
  // A plain utterance: Chrome's real one only accepts real SpeechSynthesisVoice objects for .voice.
  class FakeUtterance {
    constructor(text) { this.text = text ?? ""; this.lang = ""; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; this.onstart = this.onend = this.onerror = this.onboundary = this.onpause = this.onresume = this.onmark = null; this._l = {}; }
    addEventListener(t, f) { (this._l[t] ||= []).push(f); const prev = this["on" + t]; this["on" + t] = (e) => { prev && prev(e); (this._l[t] || []).forEach((g) => g(e)); }; }
    removeEventListener(t, f) { this._l[t] = (this._l[t] || []).filter((x) => x !== f); }
  }
  if (qa.noSynthesis) { try { Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true }); delete window.SpeechSynthesisUtterance; window.SpeechSynthesisUtterance = undefined; } catch { /* */ } }
  else { Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true }); window.SpeechSynthesisUtterance = FakeUtterance; }
})();
