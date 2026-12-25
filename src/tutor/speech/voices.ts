// Picking Barfi's English voice from what the device offers. Voice lists differ by OS and browser and arrive late
// (Chrome fills getVoices() only after "voiceschanged"), so we wait briefly and score every English voice: natural /
// neural voices first, then clear US/UK voices, local voices preferred on Android (network voices stall there).
// The pick is remembered so Barfi keeps the same voice from session to session (consistent identity).

export interface VoiceLike { name: string; lang: string; localService?: boolean; default?: boolean; voiceURI?: string }

/** Well-known clear, natural English voices, best first. Matched against the voice name. */
const KNOWN: [RegExp, number][] = [
  [/Microsoft (Ava|Aria|Jenny|Emma|Andrew|Brian|Guy|Michelle).*(Natural|Online)/i, 100],
  [/(Natural|Neural)/i, 80],
  [/^Google US English$/i, 75],
  [/Samantha|Ava \(Premium\)|Ava \(Enhanced\)|Zoe|Allison|Evan|Nathan/i, 70],
  [/(Premium|Enhanced)/i, 65],
  [/^Google UK English Female$/i, 60],
  [/Karen|Moira|Tessa|Serena|Daniel/i, 50],
  [/en-us-x-[a-z]{3}-(local|network)/i, 45], // Android Google TTS voices
  [/Microsoft (Zira|David|Mark|Hazel|Susan)/i, 30],
];
/** Voices that sound wrong for a friendly teacher (novelty / robotic). */
const AVOID = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Princess|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley|eSpeak/i;

const LANG_BONUS: Record<string, number> = { "en-us": 12, "en-gb": 8, "en-au": 4, "en-ca": 4, "en-ie": 3, "en-nz": 3 };

export function scoreVoice(v: VoiceLike, opts: { preferLocal?: boolean; wantLang?: string } = {}): number {
  const lang = v.lang.replace("_", "-").toLowerCase();
  if (!lang.startsWith("en")) return -Infinity;
  if (AVOID.test(v.name)) return -1000;
  let s = 0;
  for (const [re, pts] of KNOWN) if (re.test(v.name) || re.test(v.voiceURI ?? "")) { s = Math.max(s, pts); }
  s += LANG_BONUS[lang.slice(0, 5)] ?? 0;
  if (opts.wantLang && lang === opts.wantLang.toLowerCase()) s += 6;
  if (opts.preferLocal && v.localService === false) s -= 60;
  if (v.default) s += 1;
  return s;
}

/** English voices, best first. */
export function rankEnglishVoices<V extends VoiceLike>(voices: readonly V[], opts: { preferLocal?: boolean; wantLang?: string } = {}): V[] {
  return voices
    .map((v) => ({ v, s: scoreVoice(v, opts) }))
    .filter((x) => x.s > -Infinity)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.v);
}

export const VOICE_PREF_KEY = "barfi.tutor.voice";

function storage(): Storage | null {
  try { return (globalThis as unknown as { localStorage?: Storage }).localStorage ?? null; } catch { return null; }
}
export function preferredVoiceName(): string | null { try { return storage()?.getItem(VOICE_PREF_KEY) ?? null; } catch { return null; } }
export function setPreferredVoiceName(name: string | null): void {
  try { if (name) storage()?.setItem(VOICE_PREF_KEY, name); else storage()?.removeItem(VOICE_PREF_KEY); } catch { /* private mode */ }
}

/** The learner's saved voice if this device still has it, else the best-scored English voice. */
export function pickEnglishVoice<V extends VoiceLike>(voices: readonly V[], opts: { preferLocal?: boolean; wantLang?: string; preferred?: string | null } = {}): V | null {
  const pref = opts.preferred === undefined ? preferredVoiceName() : opts.preferred;
  if (pref) { const hit = voices.find((v) => v.name === pref && /^en/i.test(v.lang)); if (hit) return hit; }
  return rankEnglishVoices(voices, opts)[0] ?? null;
}

type Synth = { getVoices(): SpeechSynthesisVoice[]; addEventListener?(t: "voiceschanged", f: () => void): void; removeEventListener?(t: "voiceschanged", f: () => void): void };

let cached: Promise<SpeechSynthesisVoice[]> | null = null;
/** The device's voices, waiting up to `timeoutMs` for Chrome's late list. Cached once non-empty. */
export function loadVoices(synth: Synth, timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  if (cached) return cached;
  const p = new Promise<SpeechSynthesisVoice[]>((resolve) => {
    const now = synth.getVoices();
    if (now.length) return resolve(now);
    let done = false;
    const finish = () => { if (done) return; done = true; synth.removeEventListener?.("voiceschanged", finish); resolve(synth.getVoices()); };
    synth.addEventListener?.("voiceschanged", finish);
    setTimeout(finish, timeoutMs);
  });
  cached = p.then((v) => { if (!v.length) cached = null; return v; });
  return cached;
}
/** For tests and when the OS voice list changes. */
export function resetVoiceCache(): void { cached = null; }
