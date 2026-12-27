// Text Barfi (Super Barfi tab → "Text Barfi"): the learner types any question, Barfi answers in text.
// Talks to api/tutor.ts action "chat" with the learner's sign-in token. No session, no clock. Plans (server-enforced):
// free 5 messages a day, Super 30 per rolling 12 hours (no counter shown to Super).
//
// PRIVACY (owner rule, Dec 2026): the chat may be kept ON THIS DEVICE ONLY (localStorage, last 100 messages) so it is
// still there when the screen reopens, and the learner can clear it. It is never sent to Supabase or saved on the
// server; the server only sees the last few messages to answer and forgets them.
import { TUTOR_URL, problemOf, supabaseToken } from "./conversation";
import { noteQuota } from "./plan";
import type { TutorProblem } from "./types";
import { MAX_CHAT_CONTEXT, MAX_CHAT_INPUT, type ChatLang } from "../../api/_lib/tutor/chat";

export { MAX_CHAT_INPUT, type ChatLang };
export interface ChatMsg { id: string; role: "user" | "barfi"; text: string; lang?: ChatLang }

const CHAT_KEY = "barfi-text-chat";
const UI_KEY = "barfi-super-ui";
export const MAX_SAVED = 100;

const read = <T>(k: string): T | null => { try { const s = localStorage.getItem(k); return s ? (JSON.parse(s) as T) : null; } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or private mode */ } };

/** The chat kept on this device (newest last), at most MAX_SAVED messages. */
export function loadChat(): ChatMsg[] {
  const a = read<unknown[]>(CHAT_KEY);
  if (!Array.isArray(a)) return [];
  return a.filter((m): m is ChatMsg => !!m && typeof m === "object" && ((m as ChatMsg).role === "user" || (m as ChatMsg).role === "barfi") && typeof (m as ChatMsg).text === "string" && typeof (m as ChatMsg).id === "string").slice(-MAX_SAVED);
}
export const saveChat = (msgs: ChatMsg[]) => write(CHAT_KEY, msgs.slice(-MAX_SAVED));
export const clearChat = () => { try { localStorage.removeItem(CHAT_KEY); } catch { /* ignore */ } };

/** Which Super Barfi tab and Text Barfi language were used last (settings only, no chat text). */
export type SuperTab = "call" | "text";
export interface SuperUi { tab: SuperTab; chatLang: ChatLang | null }
export function loadSuperUi(): SuperUi {
  const u = read<Partial<SuperUi>>(UI_KEY) ?? {};
  return { tab: u.tab === "text" ? "text" : "call", chatLang: u.chatLang === "fa" || u.chatLang === "ps" || u.chatLang === "en" ? u.chatLang : null };
}
export const saveSuperUi = (u: SuperUi) => write(UI_KEY, u);

export type ChatResult = { ok: true; reply: string } | { ok: false; problem: TutorProblem | "too-long" | "offline" | "super-busy" };

export interface ChatDeps { url: string; fetch: typeof fetch; online(): boolean; timeoutMs?: number; token?: (refresh?: boolean) => Promise<string | null> }
const defaultDeps: ChatDeps = { url: TUTOR_URL, fetch: (...a) => fetch(...a), online: () => typeof navigator === "undefined" || navigator.onLine !== false, token: supabaseToken };

/**
 * Ask Barfi. `history` is the conversation so far ending with the learner's new message; the last 10 are sent.
 * With `onText`, the answer is streamed: onText gets the whole text so far each time more arrives (the server answers
 * application/x-ndjson), and the result still carries the final, cleaned answer. A server that does not stream
 * answers with plain JSON, which works the same way (onText is then not called).
 */
export async function askBarfi(lang: ChatLang, history: Pick<ChatMsg, "role" | "text">[], d: ChatDeps = defaultDeps, onText?: (soFar: string) => void): Promise<ChatResult> {
  const last = history[history.length - 1];
  if (!last || last.role !== "user" || !last.text.trim()) return { ok: false, problem: "error" };
  if (last.text.trim().length > MAX_CHAT_INPUT) return { ok: false, problem: "too-long" };
  if (!d.online()) return { ok: false, problem: "offline" };
  const messages = history.slice(-MAX_CHAT_CONTEXT).map((m) => ({ role: m.role, text: m.text }));
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), d.timeoutMs ?? 35_000);
  try {
    const send = async (refresh: boolean) => {
      const token = d.token ? await d.token(refresh).catch(() => null) : null;
      return d.fetch(d.url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ action: "chat", lang, messages, ...(onText ? { stream: true } : {}) }), signal: ctl.signal });
    };
    let r = await send(false);
    if (r.status === 401 && d.token) r = await send(true); // an expired sign-in: refresh it once
    if (r.ok && (r.headers.get("content-type") ?? "").includes("application/x-ndjson")) return await readChatStream(r, onText);
    const isJson = (r.headers.get("content-type") ?? "").includes("application/json");
    const j = isJson ? ((await r.json().catch(() => null)) as { reply?: unknown; error?: string; quota?: unknown; plan?: string } | null) : null;
    if (j) noteQuota("chat", r.status === 429 && (j.error === "limit" || j.plan === "super") ? j : j.quota);
    if (r.ok && j && typeof j.reply === "string" && j.reply.trim()) return { ok: true, reply: j.reply };
    if (r.status === 400 && j?.error === "too-long") return { ok: false, problem: "too-long" };
    if (r.status === 429 && j?.plan === "super") return { ok: false, problem: "super-busy" }; // Super used up: "busy", no counter
    return { ok: false, problem: problemOf(r.ok && !isJson ? 404 : r.status, j?.error) };
  } catch {
    return { ok: false, problem: d.online() ? "unavailable" : "offline" };
  } finally { clearTimeout(timer); }
}

interface StreamLine { t?: unknown; done?: unknown; reply?: unknown; quota?: unknown; error?: unknown }

/** Reads Text Barfi's streamed answer: {"t"} pieces, then {"done", reply, quota} or {"error"}. */
export async function readChatStream(r: Response, onText?: (soFar: string) => void): Promise<ChatResult> {
  const reader = r.body?.getReader();
  if (!reader) return { ok: false, problem: "error" };
  const dec = new TextDecoder();
  let buf = "", text = "";
  const handle = (raw: string): ChatResult | null => {
    let j: StreamLine | null = null;
    try { j = JSON.parse(raw) as StreamLine; } catch { return null; }
    if (typeof j?.t === "string") { text += j.t; onText?.(text); return null; }
    if (j?.done === true && typeof j.reply === "string" && j.reply.trim()) { noteQuota("chat", j.quota); return { ok: true, reply: j.reply }; }
    if (j?.error) return { ok: false, problem: j.error === "timeout" ? "unavailable" : "error" };
    return null;
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buf += dec.decode(value, { stream: !done });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const l = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
      if (!l) continue;
      const out = handle(l);
      if (out) { reader.cancel().catch(() => {}); return out; }
    }
    if (done) break;
  }
  const out = buf.trim() ? handle(buf.trim()) : null;
  return out ?? { ok: false, problem: "error" };
}

/** Splits an answer into lines and **bold** runs for rendering as plain React text (no HTML is ever injected). */
export type Span = { text: string; bold: boolean };
export interface Line { kind: "p" | "li"; marker?: string; spans: Span[] }
export function formatReply(text: string): Line[] {
  return text.split("\n").map((raw) => raw.trim()).filter(Boolean).map((l) => {
    const m = /^(?:([-•*])|(\d{1,2}[.)]))\s+(.*)$/.exec(l);
    const body = m ? m[3] : l;
    const spans: Span[] = body.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((s) => s.startsWith("**") && s.endsWith("**") && s.length > 4 ? { text: s.slice(2, -2), bold: true } : { text: s.replace(/\*\*/g, ""), bold: false });
    return m ? { kind: "li" as const, marker: m[2] ? m[2] : "•", spans } : { kind: "p" as const, spans };
  });
}
