// The Gemini Live WebSocket protocol (BidiGenerateContent), the parts the tutor call uses. Pure: messages in,
// events out; failures classified so the call can fall back to the recorded-turn flow.
// Reference: https://ai.google.dev/api/live (close codes: 1011 = 429 RESOURCE_EXHAUSTED / 5xx, 1008 = auth/policy).

export type LiveFailKind = "quota" | "unavailable" | "timeout" | "auth" | "config" | "network" | "unsupported" | "mic";

export type LiveEvent =
  | { type: "ready" }
  | { type: "audio"; data: string; mime: string }
  | { type: "barfiText"; text: string }
  | { type: "learnerText"; text: string }
  | { type: "turnComplete" }
  | { type: "interrupted" }
  | { type: "goAway"; timeLeft: string | null }
  | { type: "error"; kind: LiveFailKind; detail: string };

interface ServerMessage {
  setupComplete?: unknown;
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { data?: string; mimeType?: string }; text?: string }[] };
    outputTranscription?: { text?: string };
    inputTranscription?: { text?: string };
    turnComplete?: boolean;
    interrupted?: boolean;
  };
  goAway?: { timeLeft?: string };
  error?: { code?: number; status?: string; message?: string };
}

/** Events in one server message (a message can carry several parts at once). */
export function parseServerMessage(text: string): LiveEvent[] {
  let m: ServerMessage;
  try { m = JSON.parse(text) as ServerMessage; } catch { return []; }
  const out: LiveEvent[] = [];
  if (m.setupComplete !== undefined) out.push({ type: "ready" });
  const sc = m.serverContent;
  if (sc) {
    if (sc.interrupted) out.push({ type: "interrupted" });
    for (const p of sc.modelTurn?.parts ?? []) if (p.inlineData?.data && /^audio\//.test(p.inlineData.mimeType ?? "audio/pcm")) out.push({ type: "audio", data: p.inlineData.data, mime: p.inlineData.mimeType ?? "audio/pcm;rate=24000" });
    if (sc.inputTranscription?.text) out.push({ type: "learnerText", text: sc.inputTranscription.text });
    if (sc.outputTranscription?.text) out.push({ type: "barfiText", text: sc.outputTranscription.text });
    if (sc.turnComplete) out.push({ type: "turnComplete" });
  }
  if (m.goAway) out.push({ type: "goAway", timeLeft: m.goAway.timeLeft ?? null });
  if (m.error) out.push({ type: "error", kind: classifyStatus(m.error.code ?? 0, `${m.error.status ?? ""} ${m.error.message ?? ""}`), detail: String(m.error.status ?? m.error.code ?? "") });
  return out;
}

function classifyStatus(code: number, text: string): LiveFailKind {
  if (code === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(text)) return "quota";
  if (code === 401 || code === 403 || /UNAUTHENTICATED|PERMISSION_DENIED|expired/i.test(text)) return "auth";
  if (code === 400 || code === 404 || /INVALID_ARGUMENT|NOT_FOUND|FAILED_PRECONDITION/i.test(text)) return "config";
  if (code === 504 || /DEADLINE_EXCEEDED/i.test(text)) return "timeout";
  return "unavailable";
}

/** Why the socket closed, as a fall-back reason. 1000 from our own close() is not a failure (null). */
export function classifyClose(code: number, reason: string, closedByUs: boolean): LiveFailKind | null {
  if (closedByUs) return null;
  if (/RESOURCE_EXHAUSTED|quota|429|rate.?limit/i.test(reason)) return "quota";
  if (code === 1011) return /DEADLINE|504/i.test(reason) ? "timeout" : "unavailable";
  if (code === 1008) return /inactivity|ABORTED/i.test(reason) ? "timeout" : "auth";
  if (code === 1007) return "config";
  if (code === 1006 || code === 1001) return "network";
  return "unavailable";
}

export const setupMessage = (model: string) => JSON.stringify({ setup: { model: `models/${model}` } });
export const audioMessage = (b64: string, rate = 16_000) => JSON.stringify({ realtimeInput: { audio: { data: b64, mimeType: `audio/pcm;rate=${rate}` } } });
export const audioEndMessage = () => JSON.stringify({ realtimeInput: { audioStreamEnd: true } });
export const textMessage = (text: string, turnComplete: boolean) => JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete } });
