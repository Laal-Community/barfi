// Runs the REAL api/tutor.ts (bundled with rolldown) behind a tiny Node HTTP server that mimics Vercel's
// req/res, so the live tests exercise the real server code with the real LLM (Gonka) instead of the mock.
//
//   GONKA_API_KEY=... GONKA_BASE_URL=https://.../v1 GONKA_MODEL=... TUTOR_SESSION_SECRET=... node server/api-server.mjs
//   (port: API_PORT, default 4318). Keys come from the environment only; nothing is written to disk.
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const out = fileURLToPath(new URL("../.build/tutor.mjs", import.meta.url));
mkdirSync(fileURLToPath(new URL("../.build", import.meta.url)), { recursive: true });
execFileSync(`${root}/node_modules/.bin/rolldown`, [`${root}/api/tutor.ts`, "--format", "esm", "--platform", "node", "--file", out], { stdio: "inherit", cwd: root });
const handler = (await import(pathToFileURL(out).href)).default;

const port = Number(process.env.API_PORT ?? 4318);
createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  let body = raw;
  if ((req.headers["content-type"] ?? "").includes("application/json") && raw) { try { body = JSON.parse(raw); } catch { body = raw; } }
  const vres = {
    statusCode: 200,
    status(c) { this.statusCode = c; res.statusCode = c; return this; },
    setHeader(n, v) { res.setHeader(n, v); },
    json(b) { if (!res.getHeader("content-type")) res.setHeader("content-type", "application/json"); res.end(JSON.stringify(b)); },
    end() { res.end(); },
  };
  try { await handler({ method: req.method, headers: req.headers, body, socket: req.socket }, vres); }
  catch (e) { res.statusCode = 500; res.end(JSON.stringify({ error: String(e) })); }
}).listen(port, "127.0.0.1", () => console.log(`api/tutor live on http://127.0.0.1:${port}/api/tutor`));
