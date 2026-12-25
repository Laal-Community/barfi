// A stand-in for api/tutor.ts (contract: api/_lib/tutor/contract.ts + the header comment of api/tutor.ts), mounted
// with page.route so the tutor screen runs end to end without an LLM key and without spending the live Gonka quota.
// It keeps the real server's session rules: a server-stamped 5-minute deadline, 410 session-over after
// deadline + 15 s, 401 for an unknown token. Its clock is virtual: advance(ms) moves it together with page.clock.
import type { Page, Route } from "@playwright/test";
import type { Review, TurnReply } from "../../../api/_lib/tutor/contract";

export const SESSION_MS = 5 * 60_000;
const TURN_GRACE_MS = 15_000;

export interface Call { action: string; body: Record<string, unknown>; at: number; status: number }
type Fail = { status: number; error: string; times: number };

export const sampleReply = (say: string, extra: Partial<TurnReply> = {}): TurnReply => ({
  say, explain: null, correction: null, vocab: [], pronunciation: [], mood: "happy", levelHint: null, ...extra,
});

export const sampleReview: Review = {
  summary: "You spoke for five minutes and answered every question.",
  wentWell: ["Clear greetings", "You asked a question back"],
  corrections: [{ said: "I goes to school", better: "I go to school", why: "With I, the verb has no -s.", kind: "grammar" }],
  vocab: [{ word: "weekend", meaning: "آخر هفته", example: "I play football on the weekend." }],
  pronunciation: [{ word: "school", tip: "Say sk-ool, one long oo." }],
  nextPractice: "Talk about your daily routine using I go, I eat, I study.",
  score: 72,
  suggestedLevel: "beginner",
};

export class MockTutor {
  calls: Call[] = [];
  /** Server clock = real clock + skew + virtual advance. */
  skew = 0;
  private advanced = 0;
  configured = true;
  tts = false;
  latencyMs = 150;
  private sessions = new Map<string, { exp: number; sid: string }>();
  private fails = new Map<string, Fail>();
  private n = 0;
  replies: TurnReply[] = [
    sampleReply("Hi! I'm Barfi. What did you do this morning?", { mood: "happy" }),
    sampleReply("Nice! We say: I go to school. Where is your school?", {
      mood: "encourage",
      correction: { said: "I goes to school", better: "I go to school", why: "With I, the verb has no -s.", kind: "grammar" },
      vocab: [{ word: "every day", meaning: "هر روز" }],
    }),
    sampleReply("Great sentence! What do you like to do on the weekend?", { mood: "happy", vocab: [{ word: "weekend", meaning: "آخر هفته" }] }),
  ];
  review: Review = sampleReview;

  now() { return Date.now() + this.skew + this.advanced; }
  advance(ms: number) { this.advanced += ms; }
  /** The next `times` calls of `action` answer with this status and error body. */
  failNext(action: string, status: number, error: string, times = 1) { this.fails.set(action, { status, error, times }); }
  count(action: string) { return this.calls.filter((c) => c.action === action).length; }

  async attach(page: Page, pattern: string | RegExp = /\/api\/tutor(\?|$)/) {
    await page.route(pattern, (route) => this.handle(route));
  }

  private json(route: Route, status: number, body: unknown, action: string, req: Record<string, unknown>) {
    this.calls.push({ action, body: req, at: this.now(), status });
    return route.fulfill({ status, contentType: "application/json; charset=utf-8", headers: { "cache-control": "no-store" }, body: JSON.stringify(body) });
  }

  async handle(route: Route) {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204 });
    if (this.latencyMs) await new Promise((r) => setTimeout(r, this.latencyMs));
    if (req.method() === "GET") return this.json(route, 200, { configured: this.configured, tts: this.tts, serverNow: this.now() }, "status", {});
    let b: Record<string, unknown> = {};
    try { b = JSON.parse(req.postData() || "{}"); } catch { return this.json(route, 400, { error: "bad-json" }, "?", {}); }
    const action = String(b.action ?? "");
    if (!this.configured) return this.json(route, 503, { error: "not-configured" }, action, b);
    const f = this.fails.get(action);
    if (f && f.times > 0) { f.times--; return this.json(route, f.status, { error: f.error }, action, b); }
    const now = this.now();
    switch (action) {
      case "start": {
        if (!["beginner", "intermediate", "advanced"].includes(String(b.level))) return this.json(route, 400, { error: "bad-level" }, action, b);
        const sid = `qa-${++this.n}`, token = `tok-${sid}`;
        const startedAt = now, deadline = now + SESSION_MS;
        this.sessions.set(token, { exp: deadline, sid });
        return this.json(route, 200, { token, sessionId: sid, startedAt, deadline, serverNow: this.now(), reply: this.replies[0] }, action, b);
      }
      case "turn": {
        const s = this.sessions.get(String(b.token));
        if (!s) return this.json(route, 401, { error: "bad-session" }, action, b);
        if (now > s.exp + TURN_GRACE_MS) return this.json(route, 410, { error: "session-over", serverNow: now, deadline: s.exp }, action, b);
        if (typeof b.text !== "string" || !b.text.trim()) return this.json(route, 400, { error: "bad-text" }, action, b);
        const i = Math.min(this.replies.length - 1, 1 + (this.count("turn") % Math.max(1, this.replies.length - 1)));
        let reply = this.replies[i];
        if (b.explainIn === "fa" || b.explainIn === "ps") reply = { ...reply, explain: b.explainIn === "fa" ? "یعنی: با «I» فعل «s» نمی‌گیرد." : "یعني: د «I» سره فعل «s» نه اخلي." };
        return this.json(route, 200, { reply, serverNow: this.now(), deadline: s.exp }, action, b);
      }
      case "review": {
        const s = this.sessions.get(String(b.token));
        if (!s) return this.json(route, 401, { error: "bad-session" }, action, b);
        return this.json(route, 200, { review: this.review }, action, b);
      }
      case "tts":
        if (!this.tts) return this.json(route, 404, { error: "no-cloud-voice" }, action, b);
        return this.json(route, 404, { error: "no-cloud-voice" }, action, b);
      default:
        return this.json(route, 400, { error: "bad-action" }, action, b);
    }
  }
}
