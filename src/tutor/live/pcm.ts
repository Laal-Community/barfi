// Raw PCM helpers for the Gemini Live call (pure). The Live API takes 16-bit little-endian PCM at 16 kHz from the
// microphone and answers with 16-bit PCM at 24 kHz (https://ai.google.dev/gemini-api/docs/live-guide#audio-formats).
// Everything stays in memory for the moment it is played or sent; nothing is ever stored.

export const MIC_RATE = 16_000;
export const OUT_RATE = 24_000;

/** Down-sample (box filter) a mono float block to 16 kHz 16-bit PCM. */
export function toPcm16k(input: Float32Array, inRate: number): Int16Array {
  const ratio = inRate / MIC_RATE;
  const n = Math.floor(input.length / ratio);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let k = a; k < b && k < input.length; k++) s += input[k];
    const v = Math.max(-1, Math.min(1, s / (b - a)));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
}

/** Root-mean-square level of a float block (0..1). */
export function rms(x: Float32Array, from = 0, to = x.length): number {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] * x[i];
  return to > from ? Math.sqrt(s / (to - from)) : 0;
}

export function int16ToFloat(x: Int16Array): Float32Array {
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i] / 0x8000;
  return out;
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function bytesToBase64(bytes: Uint8Array): string {
  let out = "";
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  if (i < bytes.length) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8);
    out += B64[n >> 18] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=") + "=";
  }
  return out;
}

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0, buf = 0, bits = 0;
  for (let i = 0; i < clean.length; i++) {
    buf = (buf << 6) | B64.indexOf(clean[i]);
    bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = (buf >> bits) & 0xff; }
  }
  return out.subarray(0, o);
}

/** Int16 PCM (little-endian) → base64, for realtimeInput.audio.data. */
export function pcmToBase64(x: Int16Array): string {
  const b = new Uint8Array(x.length * 2);
  for (let i = 0; i < x.length; i++) { b[2 * i] = x[i] & 0xff; b[2 * i + 1] = (x[i] >> 8) & 0xff; }
  return bytesToBase64(b);
}

/** base64 16-bit little-endian PCM (the model's audio) → float samples. */
export function base64ToFloat(b64: string): Float32Array {
  const b = base64ToBytes(b64);
  const n = b.length >> 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let v = b[2 * i] | (b[2 * i + 1] << 8); if (v >= 0x8000) v -= 0x10000; out[i] = v / 0x8000; }
  return out;
}

/** Sample rate from a mime type like "audio/pcm;rate=24000" (default 24 kHz). */
export const rateOf = (mime: string | undefined) => Number(/rate=(\d+)/.exec(mime ?? "")?.[1]) || OUT_RATE;
