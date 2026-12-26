// QA integration test of the whole api/tutor.ts handler (not its parts): session lifecycle with the server clock,
// token forgery, validation, rate limits, CORS and secrecy. The LLM (Gonka, OpenAI-compatible) is faked at fetch.
// Owned by QA (Agent 8); the layer owners' unit tests stay next to their code.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "qa-secret-gonka-key-123";
const SECRET = "qa-session-secret-456";
let llmCalls = 0;
let llmAnswer: () => Response;

const turnJson = (say: string, extra: Record<string, unknown> = {}) => JSON.stringify({ say, explain: null, correction: null, vocab: [], pronunciation: [], mood: "happy", levelHint: null, ...extra });
const okLlm = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { "content-type": "application/json" } });

type Handler = (req: unknown, res: unknown) => Promise<void>;
let handler: Handler;

interface Out { status: number; headers: Record<string, string>; body: Record<string, unknown> }
async function call(method: string, body?: unknown, headers: Record<string, string> = {}, ip = "10.0.0.1"): Promise<Out> {
  const out: Out = { status: 200, headers: {}, body: {} };
  const res = {
    status(c: number) { out.status = c; return res; },
    setHeader(n: string, v: string) { out.headers[n.toLowerCase()] = v; },
    json(b: Record<string, unknown>) { out.body = b; },
    end() {},
  };
  // every tutor action needs a signed-in learner: one learner per IP here (guest: "1" sends no token)
  const { guest, ...rest } = headers;
  await handler({ method, body, headers: { "x-forwarded-for": ip, ...(guest ? {} : { authorization: `Bearer qa-${ip}` }), ...rest }, socket: { remoteAddress: ip } }, res);
  return out;
}

beforeAll(async () => {
  for (const k of ["GROQ_API_KEY", "CF_ACCOUNT_ID", "CF_API_TOKEN", "GONKA2_API_KEY", "GEMINI_API_KEY", "TUTOR_PROVIDERS", "ELEVENLABS_API_KEY"]) vi.stubEnv(k, ""); // the sandbox may have real provider vars
  vi.stubEnv("GONKA_API_KEY", KEY);
  vi.stubEnv("GONKA_BASE_URL", "https://gonka.test/v1");
  vi.stubEnv("GONKA_MODEL", "test-model");
  vi.stubEnv("TUTOR_SESSION_SECRET", SECRET);
  vi.stubEnv("TUTOR_LLM_PROVIDER", "gonka");
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    if (u.startsWith("https://gonka.test/")) { llmCalls++; return llmAnswer(); }
    const j = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
    // Supabase user lookup: a learner id per "qa-<ip>" token
    if (u.endsWith("/auth/v1/user")) {
      const t = String((init?.headers as Record<string, string>)?.authorization ?? "");
      const m = /qa-10\.1\.(\d+)\.(\d+)/.exec(t) ?? /qa-10\.0\.0\.(\d+)()/.exec(t);
      if (!m) return new Response("{}", { status: 401 });
      return j({ id: `00000000-0000-4000-8000-${(Number(m[1]) * 1000 + Number(m[2] || 0) + 1).toString().padStart(12, "0")}` });
    }
    // plan limits: a Super learner here (5-minute calls); the free plan is tested in api/tutor.test.ts
    if (u.includes("/rpc/tutor_quota")) return j({ ok: true, plan: "super", kind: "call", used: 0, limit: 2, remaining: 2, reset_at: Date.now() + 3600_000, call_seconds: 300, super_until: 253402300799000 });
    return new Response("{}", { status: 401 });
  }));
  handler = (await import("../../api/tutor")).default as Handler;
});
afterAll(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });
beforeEach(() => { llmCalls = 0; llmAnswer = () => okLlm(turnJson("Hello! How are you today?")); });

let ipN = 0;
const freshIp = () => `10.1.${Math.floor(++ipN / 250)}.${ipN % 250}`;

describe("api/tutor handler (QA)", () => {
  it("GET reports configured and a server clock, never the key", async () => {
    const r = await call("GET");
    expect(r.status).toBe(200);
    expect(r.body.configured).toBe(true);
    expect(typeof r.body.serverNow).toBe("number");
    expect(JSON.stringify(r)).not.toContain(KEY);
  });

  it("start → 5-minute server deadline; turn works; turn after deadline+15s is 410; review still allowed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = new Date("2026-12-25T06:00:00Z").getTime();
    vi.setSystemTime(t0);
    const ip = freshIp();
    const s = await call("POST", { action: "start", level: "beginner", lang: "fa" }, {}, ip);
    expect(s.status).toBe(200);
    expect((s.body.deadline as number) - (s.body.startedAt as number)).toBe(300_000);
    expect(JSON.stringify(s.body)).not.toContain(KEY);
    const token = s.body.token as string;
    const history = [{ role: "barfi", text: "Hello!" }];

    vi.setSystemTime(t0 + 200_000);
    llmAnswer = () => okLlm(turnJson("We say: I went. Where did you go?", { correction: { said: "I goed", better: "I went", why: "irregular", kind: "grammar" } }));
    const t = await call("POST", { action: "turn", token, history, text: "I goed to park", secondsLeft: 999 }, {}, ip);
    expect(t.status).toBe(200);
    expect((t.body.reply as { correction: unknown }).correction).toBeTruthy();

    vi.setSystemTime(t0 + 300_000 + 14_000); // inside the 15 s grace
    expect((await call("POST", { action: "turn", token, history, text: "ok", secondsLeft: 1 }, {}, ip)).status).toBe(200);
    vi.setSystemTime(t0 + 300_000 + 16_000);
    const late = await call("POST", { action: "turn", token, history, text: "still here", secondsLeft: 1 }, {}, ip);
    expect(late.status).toBe(410);
    expect(late.body.error).toBe("session-over");

    llmAnswer = () => okLlm(JSON.stringify({ summary: "Good", wentWell: ["a"], corrections: [], vocab: [], pronunciation: [], nextPractice: "Practise past tense verbs", score: 70, suggestedLevel: "beginner" }));
    const rv = await call("POST", { action: "review", token, history, notes: [] }, {}, ip);
    expect(rv.status).toBe(200);
    vi.setSystemTime(t0 + 300_000 + 11 * 60_000);
    expect((await call("POST", { action: "review", token, history, notes: [] }, {}, ip)).status).toBe(410);
    vi.useRealTimers();
  });

  it("a forged or tampered token is refused without calling the LLM", async () => {
    const ip = freshIp();
    const s = await call("POST", { action: "start", level: "advanced", lang: "ps" }, {}, ip);
    const token = s.body.token as string;
    llmCalls = 0;
    const [payload, sig] = token.split(".");
    const tampered = `${payload.slice(0, -2)}${payload.slice(-2) === "AA" ? "BB" : "AA"}.${sig}`;
    for (const bad of [tampered, "abc.def", `${payload}.`, "x".repeat(50)]) {
      const r = await call("POST", { action: "turn", token: bad, history: [], text: "hi", secondsLeft: 100 }, {}, ip);
      expect([400, 401]).toContain(r.status);
    }
    expect(llmCalls).toBe(0);
  });

  it("the client cannot extend its time: secondsLeft from the app is ignored for the deadline", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = new Date("2026-12-25T07:00:00Z").getTime();
    vi.setSystemTime(t0);
    const ip = freshIp();
    const s = await call("POST", { action: "start", level: "beginner", lang: "fa" }, {}, ip);
    vi.setSystemTime(t0 + 400_000);
    const r = await call("POST", { action: "turn", token: s.body.token, history: [], text: "hi", secondsLeft: 300 }, {}, ip);
    expect(r.status).toBe(410);
    vi.useRealTimers();
  });

  it("validates input: bad JSON 400, empty turn 400, oversized utterance 413, unknown action 400", async () => {
    const ip = freshIp();
    expect((await call("POST", "{not json", {}, ip)).status).toBe(400);
    expect((await call("POST", [1, 2], {}, ip)).status).toBe(400);
    const s = await call("POST", { action: "start", level: "beginner", lang: "fa" }, {}, ip);
    const token = s.body.token as string;
    expect((await call("POST", { action: "turn", token, history: [], text: "   ", secondsLeft: 100 }, {}, ip)).status).toBe(400);
    expect((await call("POST", { action: "turn", token, history: [], text: "a".repeat(5000), secondsLeft: 100 }, {}, ip)).status).toBe(413);
    expect((await call("POST", { action: "drop-tables" }, {}, ip)).status).toBe(400);
    expect((await call("PUT", {}, {}, ip)).status).toBe(405);
  });

  it("guests are asked to sign in; a learner's session starts are rate limited (6 per hour, api/_lib/tutor/limits.ts)", async () => {
    const ip = freshIp();
    expect((await call("POST", { action: "start", level: "beginner", lang: "fa" }, { guest: "1" }, ip)).body).toEqual({ error: "sign-in" });
    const codes: number[] = [];
    // replace: true ends the learner's previous live session (one live session per learner, else 409)
    for (let i = 0; i < 8; i++) codes.push((await call("POST", { action: "start", level: "beginner", lang: "fa", replace: true }, {}, ip)).status);
    expect(codes.slice(0, 6)).toEqual([200, 200, 200, 200, 200, 200]);
    expect(codes.slice(6)).toEqual([429, 429]);
  });

  it("an LLM rate limit becomes 429 busy; an LLM outage becomes 502, never a stack trace or the key", async () => {
    const ip = freshIp();
    llmAnswer = () => new Response("slow down", { status: 429 });
    const a = await call("POST", { action: "start", level: "beginner", lang: "fa" }, {}, ip);
    expect(a.status).toBe(429);
    expect(a.body.error).toBe("busy");
    llmAnswer = () => new Response(`internal error with ${KEY}`, { status: 500 });
    const b = await call("POST", { action: "start", level: "beginner", lang: "fa" }, {}, ip);
    expect(b.status).toBe(502);
    expect(JSON.stringify(b.body)).not.toContain(KEY);
  });

  it("model output that is not JSON still gives a usable spoken reply (or a clean 502)", async () => {
    const ip = freshIp();
    llmAnswer = () => okLlm("<think>hmm</think>Sure! Let's talk about your day. What did you eat for breakfast?");
    const r = await call("POST", { action: "start", level: "beginner", lang: "fa" }, {}, ip);
    expect([200, 502]).toContain(r.status);
    if (r.status === 200) {
      const say = (r.body.reply as { say: string }).say;
      expect(say).not.toContain("<think>");
      expect(say.length).toBeGreaterThan(3);
    }
  });

  it("CORS: the APK origin and the site are allowed; an unknown origin gets no allow header", async () => {
    const ok = await call("OPTIONS", undefined, { origin: "https://localhost" });
    expect(ok.status).toBe(204);
    expect(ok.headers["access-control-allow-origin"]).toBe("https://localhost");
    const site = await call("GET", undefined, { origin: "https://barfiaf.vercel.app" });
    expect(site.headers["access-control-allow-origin"]).toBe("https://barfiaf.vercel.app");
    const evil = await call("GET", undefined, { origin: "https://evil.example" });
    expect(evil.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
