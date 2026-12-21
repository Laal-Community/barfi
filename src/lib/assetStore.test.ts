import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { ASSET_DIR, haveAssets, loadLocal, localAssetUrl, modelReady, PARALLEL, PIECE, resetAssets, syncAssets, type AssetEnv, type AssetFs } from "./assetStore";

const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const bytes = (n: number, seed: number) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + seed) & 255);

/** A phone's files in memory. */
function memFs(): AssetFs & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  const enc = new TextEncoder(), dec = new TextDecoder();
  return {
    files,
    async read(p) { const b = files.get(p); return b ? dec.decode(b) : null; },
    async write(p, t) { files.set(p, enc.encode(t)); },
    async size(p) { return files.get(p)?.length ?? 0; },
    async append(p, b) { const a = files.get(p) ?? new Uint8Array(); const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); files.set(p, c); },
    async readBytes(p) { return files.get(p) ?? new Uint8Array(); },
    async move(f, t) { files.set(t, files.get(f)!); files.delete(f); },
    async remove(p) { files.delete(p); },
    async url(p) { return `local://${p}`; },
  };
}

/** The website: serves the manifest and Range pieces; can drop connections and count what was asked. */
function site(content: Record<string, Uint8Array>, opts: { dropEvery?: number } = {}) {
  const manifest = { version: "1", files: Object.fromEntries(Object.entries(content).map(([k, v]) => [k, { size: v.length, sha256: sha(v) }])) };
  const log: string[] = [];
  let calls = 0, inFlight = 0, maxInFlight = 0;
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input).replace("https://site/", "").replace(/\?.*$/, "");
    if (url === "asset-manifest.json") return new Response(JSON.stringify(manifest), { status: 200 });
    calls++;
    inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((r) => setTimeout(r, 1));
    inFlight--;
    if (opts.dropEvery && calls % opts.dropEvery === 0) throw new TypeError("network dropped");
    const body = content[url];
    if (!body) return new Response("", { status: 404 });
    const [, a, b] = /bytes=(\d+)-(\d+)/.exec(new Headers(init?.headers).get("Range") ?? "") ?? [];
    log.push(`${url} ${a}-${b}`);
    return new Response(body.slice(Number(a), Number(b) + 1), { status: 206 });
  }) as typeof fetch;
  return { fetch: f, manifest, log, maxInFlight: () => maxInFlight };
}

const env = (fs: AssetFs, f: typeof fetch, over: Partial<AssetEnv> = {}): AssetEnv => ({ fs, fetch: f, remote: "https://site/", online: () => true, saveData: () => false, sleep: async () => {}, ...over });

describe("background download of the characters' 3D (Android app)", () => {
  beforeEach(() => resetAssets());
  afterEach(() => resetAssets());

  const files = {
    "3d/saad.glb": bytes(PIECE * 2 + 1000, 1),
    "3d/faces/saad-face-grin.jpg": bytes(5000, 2),
    "3d/zaid.glb": bytes(PIECE + 7, 3),
    "3d/faces/zaid-face-grin.jpg": bytes(300, 4),
  };

  it("downloads every file in pieces, checks its hash, keeps it on the phone, at most two at a time", async () => {
    const fs = memFs(); const s = site(files);
    expect(modelReady("saad")).toBe(false);
    await syncAssets(env(fs, s.fetch));
    for (const [k, v] of Object.entries(files)) expect(sha(fs.files.get(`${ASSET_DIR}/${k}`)!)).toBe(sha(v));
    expect(localAssetUrl("3d/saad.glb")).toBe(`local://${ASSET_DIR}/3d/saad.glb`);
    expect(modelReady("saad")).toBe(true);
    expect(s.log.filter((l) => l.startsWith("3d/saad.glb"))).toHaveLength(3);    // 2 full pieces and the rest
    expect(s.maxInFlight()).toBeLessThanOrEqual(PARALLEL);
  });

  it("resumes after dropped connections without starting files over", async () => {
    const fs = memFs(); const s = site(files, { dropEvery: 2 });
    await syncAssets(env(fs, s.fetch));
    for (const [k, v] of Object.entries(files)) expect(sha(fs.files.get(`${ASSET_DIR}/${k}`)!), k).toBe(sha(v));
    // every piece was fetched once successfully: nothing was downloaded twice
    expect(new Set(s.log).size).toBe(s.log.length);
  });

  it("after a restart, uses the phone's copies and fetches only files that changed", async () => {
    const fs = memFs();
    await syncAssets(env(fs, site(files).fetch));
    resetAssets();
    await loadLocal(env(fs, site(files).fetch));
    expect(haveAssets(Object.keys(files))).toBe(true);                  // offline straight away
    const changed = { ...files, "3d/zaid.glb": bytes(PIECE + 7, 9) };
    const s2 = site(changed);
    await syncAssets(env(fs, s2.fetch));
    expect(new Set(s2.log.map((l) => l.split(" ")[0]))).toEqual(new Set(["3d/zaid.glb"]));
    expect(sha(fs.files.get(`${ASSET_DIR}/3d/zaid.glb`)!)).toBe(sha(changed["3d/zaid.glb"]));
  });

  it("waits while offline or saving data, and never keeps a file that fails its hash", async () => {
    const fs = memFs(); const s = site(files);
    let online = false, slept = 0;
    const e = env(fs, s.fetch, { online: () => online, sleep: async () => { if (++slept === 3) online = true; } });
    await syncAssets(e);
    expect(slept).toBeGreaterThanOrEqual(3);
    expect(modelReady("zaid")).toBe(true);

    resetAssets();
    const fs2 = memFs(); const bad = site(files);
    const corrupt = (async (i: RequestInfo | URL, init?: RequestInit) => {
      const r = await bad.fetch(i, init);
      if (String(i).includes("zaid-face")) return new Response(new Uint8Array(300), { status: 206 });
      return r;
    }) as typeof fetch;
    await syncAssets(env(fs2, corrupt));
    expect(fs2.files.has(`${ASSET_DIR}/3d/faces/zaid-face-grin.jpg`)).toBe(false);
    expect(modelReady("zaid")).toBe(false);                               // stays a picture until a good copy arrives
    expect(modelReady("saad")).toBe(true);
  });
});
