// Text Barfi (Super Barfi tab → "Text Barfi"): the learner types any question, Barfi answers in text.
// Talks to api/tutor.ts action "chat". No session, no clock, no sign-in token: the text chat has no time limit
// (owner rule); only the server's per-IP limits apply.
//
// PRIVACY (owner rule, Dec 2026): the chat may be kept ON THIS DEVICE ONLY (localStorage, last 100 messages) so it is
// still there when the screen reopens, and the learner can clear it. It is never sent to Supabase or saved on the
// server; the server only sees the last few messages to answer and forgets them.
import { TUTOR_URL, problemOf } from "./conversation";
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

export type ChatResult = { ok: true; reply: string } | { ok: false; problem: TutorProblem | "too-long" | "offline" };

export interface ChatDeps { url: string; fetch: typeof fetch; online(): boolean; timeoutMs?: number }
const defaultDeps: ChatDeps = { url: TUTOR_URL, fetch: (...a) => fetch(...a), online: () => typeof navigator === "undefined" || navigator.onLine !== false };

/** Ask Barfi. `history` is the conversation so far ending with the learner's new message; the last 10 are sent. */
export async function askBarfi(lang: ChatLang, history: Pick<ChatMsg, "role" | "text">[], d: ChatDeps = defaultDeps): Promise<ChatResult> {
  const last = history[history.length - 1];
  if (!last || last.role !== "user" || !last.text.trim()) return { ok: false, problem: "error" };
  if (last.text.trim().length > MAX_CHAT_INPUT) return { ok: false, problem: "too-long" };
  if (!d.online()) return { ok: false, problem: "offline" };
  const messages = history.slice(-MAX_CHAT_CONTEXT).map((m) => ({ role: m.role, text: m.text }));
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), d.timeoutMs ?? 35_000);
  try {
    const r = await d.fetch(d.url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ action: "chat", lang, messages }), signal: ctl.signal });
    const isJson = (r.headers.get("content-type") ?? "").includes("application/json");
    const j = isJson ? ((await r.json().catch(() => null)) as { reply?: unknown; error?: string } | null) : null;
    if (r.ok && j && typeof j.reply === "string" && j.reply.trim()) return { ok: true, reply: j.reply };
    if (r.status === 400 && j?.error === "too-long") return { ok: false, problem: "too-long" };
    return { ok: false, problem: problemOf(r.ok && !isJson ? 404 : r.status, j?.error) };
  } catch {
    return { ok: false, problem: d.online() ? "unavailable" : "offline" };
  } finally { clearTimeout(timer); }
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
