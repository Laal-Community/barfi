// Turning what cloud voices report into the tutor's 15-viseme timeline / word times. Pure; usable by the server
// (api/_lib/tts.ts) or the app. Sources (checked 2026-12-25):
//  * Azure Speech viseme IDs 0..21 (en-US): https://learn.microsoft.com/azure/ai-services/speech-service/how-to-speech-synthesis-viseme
//    (events come from the Speech SDK's VisemeReceived, AudioOffset in 100-ns ticks; the plain REST API has none)
//  * Amazon Polly viseme speech marks (en-US table): https://docs.aws.amazon.com/polly/latest/dg/ph-table-english-us.html
//  * ElevenLabs /with-timestamps character alignment: https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps
import type { TimedWord, Viseme, VisemeKey } from "../types";

/** Azure viseme ID -> tutor viseme. 0 silence; 1 æ ə ʌ; 2 ɑ; 3 ɔ; 4 ɛ ʊ; 5 ɝ; 6 j i ɪ; 7 w u; 8 o; 9 aʊ; 10 ɔɪ; 11 aɪ;
 *  12 h; 13 ɹ; 14 l; 15 s z; 16 ʃ tʃ dʒ ʒ; 17 ð; 18 f v; 19 d t n θ; 20 k g ŋ; 21 p b m. */
export const AZURE_VISEME: readonly Viseme[] = [
  "sil", "aa", "aa", "O", "E", "RR", "I", "U", "O", "aa", "O", "aa", "aa", "RR", "nn", "SS", "CH", "TH", "FF", "DD", "kk", "PP",
];
export const azureViseme = (id: number): Viseme => AZURE_VISEME[id] ?? "sil";

/** Azure VisemeReceived events (offset in ticks, or ms) -> a sorted, de-duplicated timeline in seconds. */
export function azureTimeline(events: readonly { visemeId: number; audioOffset?: number; offsetMs?: number }[]): VisemeKey[] {
  const keys = events
    .map((e) => ({ t: e.offsetMs !== undefined ? e.offsetMs / 1000 : (e.audioOffset ?? 0) / 1e7, v: azureViseme(e.visemeId) }))
    .filter((k) => Number.isFinite(k.t) && k.t >= 0)
    .sort((a, b) => a.t - b.t);
  return dedupe(keys);
}

/** Polly viseme value -> tutor viseme (p t S T f k i r s u @ a e E o O sil). */
export const POLLY_VISEME: Readonly<Record<string, Viseme>> = {
  p: "PP", t: "DD", S: "CH", T: "TH", f: "FF", k: "kk", i: "I", r: "RR", s: "SS", u: "U",
  "@": "aa", a: "aa", e: "E", E: "E", o: "O", O: "O", sil: "sil", l: "nn",
};

export interface PollyMark { time: number; type: "viseme" | "word" | "sentence" | "ssml"; value: string; start?: number; end?: number }

/** Polly speech marks (objects or the raw newline-delimited JSON) -> visemes + word times. */
export function pollyMarks(marks: readonly PollyMark[] | string): { visemes: VisemeKey[]; words: TimedWord[] } {
  const list: PollyMark[] = typeof marks === "string"
    ? marks.split("\n").map((l) => l.trim()).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l) as PollyMark]; } catch { return []; } })
    : [...marks];
  const visemes = dedupe(list.filter((m) => m.type === "viseme").map((m) => ({ t: m.time / 1000, v: POLLY_VISEME[m.value] ?? "nn" })).sort((a, b) => a.t - b.t));
  const words = list.filter((m) => m.type === "word").sort((a, b) => a.time - b.time).map((m) => ({ text: m.value, start: m.time / 1000 }));
  return { visemes, words };
}

/** ElevenLabs character alignment -> word start/duration. */
export function elevenWords(a: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] }): TimedWord[] {
  const out: TimedWord[] = [];
  let cur: { text: string; start: number; end: number } | null = null;
  a.characters.forEach((ch, i) => {
    const s = a.character_start_times_seconds[i] ?? 0, e = a.character_end_times_seconds[i] ?? s;
    if (/\s/.test(ch)) { if (cur) { out.push({ text: cur.text, start: cur.start, dur: Math.max(0, cur.end - cur.start) }); cur = null; } return; }
    if (!cur) cur = { text: ch, start: s, end: e }; else { cur.text += ch; cur.end = e; }
  });
  if (cur) { const c = cur as { text: string; start: number; end: number }; out.push({ text: c.text, start: c.start, dur: Math.max(0, c.end - c.start) }); }
  return out;
}

function dedupe(keys: VisemeKey[]): VisemeKey[] {
  const out: VisemeKey[] = [];
  for (const k of keys) { const p = out[out.length - 1]; if (p && p.v === k.v) continue; if (p && Math.abs(p.t - k.t) < 1e-4) { out[out.length - 1] = k; continue; } out.push(k); }
  return out;
}
