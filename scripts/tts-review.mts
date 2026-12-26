// Renders the owner's review sheet: common tutor phrases in Dari and Pashto through the cloud voice (ElevenLabs,
// eleven_v4_turbo, mp3 22.05 kHz / 32 kbps) AFTER the pronunciation layer, so the owner hears exactly what learners
// will hear. Usage: node --experimental-strip-types scripts/tts-review.mts <outdir>   (ELEVENLABS_API_KEY or an
// injected xi-api-key header; ELEVENLABS_VOICE_ID / ELEVENLABS_MODEL optional). Writes NN-lang.mp3 + manifest.json.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { forSpeech } from "../api/_lib/tts/pronunciation.ts";

const out = process.argv[2] ?? "tts-review";
mkdirSync(`${out}/audio`, { recursive: true });
const phrases = JSON.parse(readFileSync(new URL("./tts-review-phrases.json", import.meta.url), "utf8")) as Record<"fa" | "ps", string[]>;
const voice = process.env.ELEVENLABS_VOICE_ID || "hpp4J3VqNfWAUOO0d1Us";
const model = process.env.ELEVENLABS_MODEL || "eleven_v4_turbo";
const rows: { n: number; lang: string; shown: string; sent: string; file: string; chars: number; ok: boolean }[] = [];
let n = 0, chars = 0;
for (const lang of ["fa", "ps"] as const) {
  for (const shown of phrases[lang]) {
    n++;
    const sent = forSpeech(shown, lang);
    const file = `${String(n).padStart(2, "0")}-${lang}.mp3`;
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (process.env.ELEVENLABS_API_KEY) headers["xi-api-key"] = process.env.ELEVENLABS_API_KEY;
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_22050_32`, {
      method: "POST", headers, body: JSON.stringify({ text: sent, model_id: model, language_code: lang }),
    });
    const ok = r.ok;
    if (ok) writeFileSync(`${out}/audio/${file}`, Buffer.from(await r.arrayBuffer()));
    else console.error(n, lang, r.status, (await r.text()).slice(0, 200));
    chars += sent.replace(/[\u064B-\u065F\u0670]/g, "").length;
    rows.push({ n, lang, shown, sent, file, chars: sent.length, ok });
    console.log(n, lang, ok ? "ok" : "FAILED");
  }
}
writeFileSync(`${out}/manifest.json`, JSON.stringify({ voice, model, format: "mp3_22050_32", totalChars: chars, rows }, null, 2));
console.log("chars", chars);
