// One Gemini Live WebSocket session, opened with the server's ephemeral token (the API key never reaches the app).
// connect() resolves when the setup is accepted, or rejects with a LiveCallError naming why (quota, unavailable,
// timeout, ...) so the tutor can fall back to the recorded-turn flow. Nothing received or sent is kept.
import { audioEndMessage, audioMessage, classifyClose, parseServerMessage, setupMessage, textMessage, type LiveEvent, type LiveFailKind } from "./protocol";

export interface LiveGrant { token: string; model: string; url: string; startBy: number; expiresAt: number }

export class LiveCallError extends Error { constructor(public kind: LiveFailKind, msg: string = kind) { super(msg); } }

type WsLike = {
  readyState: number;
  binaryType: string;
  onopen: ((e: unknown) => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onclose: ((e: { code: number; reason: string }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
};
export type WsCtor = new (url: string) => WsLike;

export interface LiveCallLike {
  connect(): Promise<void>;
  sendAudio(b64: string): void;
  audioEnd(): void;
  sendText(text: string, turnComplete: boolean): void;
  close(): void;
  onEvent: (e: LiveEvent) => void;
  /** After connect(): the socket died. Not called for close(). */
  onFail: (kind: LiveFailKind, detail: string) => void;
}

export const CONNECT_TIMEOUT_MS = 8000;

async function textOf(data: unknown): Promise<string> {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data);
  if (data && typeof (data as Blob).text === "function") return (data as Blob).text();
  return "";
}

export class LiveCall implements LiveCallLike {
  private ws: WsLike | null = null;
  private byUs = false;
  private ready = false;
  private failed = false;
  /** Messages are handled in arrival order even though Blob.text() is async. */
  private chain: Promise<void> = Promise.resolve();
  onEvent: (e: LiveEvent) => void = () => {};
  onFail: (kind: LiveFailKind, detail: string) => void = () => {};

  constructor(private grant: LiveGrant, private Ws: WsCtor = (globalThis as unknown as { WebSocket: WsCtor }).WebSocket, private timeoutMs = CONNECT_TIMEOUT_MS) {}

  connect(): Promise<void> {
    if (!this.Ws) return Promise.reject(new LiveCallError("unsupported", "no WebSocket"));
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const done = (err: LiveCallError | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) { this.byUs = true; try { this.ws?.close(); } catch { /* ignore */ } reject(err); } else resolve();
      };
      const timer = setTimeout(() => done(new LiveCallError("timeout", "setup not answered")), this.timeoutMs);
      let ws: WsLike;
      try { ws = new this.Ws(`${this.grant.url}?access_token=${encodeURIComponent(this.grant.token)}`); }
      catch { done(new LiveCallError("network", "socket")); return; }
      this.ws = ws;
      ws.binaryType = "blob";
      ws.onopen = () => { try { ws.send(setupMessage(this.grant.model)); } catch { done(new LiveCallError("network", "send setup")); } };
      ws.onmessage = (e) => {
        this.chain = this.chain.then(async () => {
          const events = parseServerMessage(await textOf(e.data));
          for (const ev of events) {
            if (ev.type === "ready") { this.ready = true; done(null); continue; }
            if (ev.type === "error") { if (!this.ready) done(new LiveCallError(ev.kind, ev.detail)); else this.fail(ev.kind, ev.detail); continue; }
            this.onEvent(ev);
          }
        }).catch(() => {});
      };
      ws.onerror = () => { /* the close event that follows carries the code */ };
      ws.onclose = (e) => {
        const kind = classifyClose(e.code, e.reason ?? "", this.byUs);
        if (!this.ready) { done(new LiveCallError(kind ?? "network", `closed ${e.code}`)); return; }
        if (kind) this.fail(kind, `closed ${e.code}`);
      };
    });
  }

  private fail(kind: LiveFailKind, detail: string) {
    if (this.failed || this.byUs) return;
    this.failed = true;
    this.byUs = true;
    try { this.ws?.close(); } catch { /* ignore */ }
    this.onFail(kind, detail);
  }

  private send(s: string) { if (this.ws && this.ws.readyState === 1 && !this.failed) { try { this.ws.send(s); } catch { /* the close event reports it */ } } }
  sendAudio(b64: string) { this.send(audioMessage(b64)); }
  audioEnd() { this.send(audioEndMessage()); }
  sendText(text: string, turnComplete: boolean) { this.send(textMessage(text, turnComplete)); }
  close() { this.byUs = true; try { this.ws?.close(1000); } catch { /* ignore */ } this.ws = null; }
}
