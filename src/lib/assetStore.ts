// The Android app's own copy of the characters' 3D (models and face textures). They are not in the APK (it stays a
// small download, src/build/heavyAssets.ts); on the first open, right away and with or without sign-in, they download
// in the background from the website and are kept on the phone for good, in the app's private files
// (Directory.Data: /data/data/af.barfi.app/files/barfi-assets/3d/...). After that they load from there, offline.
//
// - asset-manifest.json (made at build time, src/build/assetManifest.ts) gives each file's size and SHA-256; a file is
//   downloaded only when the phone has no copy with that hash, so an update fetches only what changed.
// - Two files at a time, in 512 KB pieces (HTTP Range) appended to a .part file, so a dropped connection resumes
//   where it stopped; every piece is retried with growing pauses. Each finished file is checked against its hash.
// - Paused while offline or while the phone asks to save data; picks up again when that changes.
// - Never blocks the app: until a character's files are all here, its moments show its 2D picture standing still
//   (src/three/Live3D.tsx), and the next screen that shows it after the download draws it in 3D (no reload).
// The website never uses this: it has the files itself (and its service worker caches them).
import { ASSET_MANIFEST, type AssetManifest } from "../build/heavyAssets";

/** Where the files live under Directory.Data. */
export const ASSET_DIR = "barfi-assets";
const INDEX = `${ASSET_DIR}/index.json`;
/** Bytes per Range request. */
export const PIECE = 512 * 1024;
/** Pauses between tries of a failed piece (ms); the last one repeats. */
export const RETRY_MS = [2000, 5000, 15_000, 30_000, 60_000];
/** Files downloading at once. */
export const PARALLEL = 2;

/** The bits of the file system this needs (Capacitor Filesystem in the app, a fake in tests). */
export interface AssetFs {
  read(path: string): Promise<string | null>;            // utf8 text, or null when missing
  write(path: string, text: string): Promise<void>;       // utf8 text
  size(path: string): Promise<number>;                     // bytes, 0 when missing
  append(path: string, bytes: Uint8Array): Promise<void>;
  readBytes(path: string): Promise<Uint8Array>;
  move(from: string, to: string): Promise<void>;           // replaces `to`
  remove(path: string): Promise<void>;                     // no error when missing
  url(path: string): Promise<string>;                      // a URL the WebView can load (fetch, <img>, TextureLoader)
}

export interface AssetEnv {
  fs: AssetFs;
  fetch: typeof fetch;
  /** The website the files come from, ending in "/". */
  remote: string;
  online: () => boolean;
  saveData: () => boolean;
  sleep: (ms: number) => Promise<void>;
}

/** On the phone: path -> SHA-256 of the copy kept. */
interface LocalIndex { files: Record<string, string> }

const local = new Map<string, string>();   // path -> WebView URL of a verified copy
let manifest: AssetManifest | null = null;
let running: Promise<void> | null = null;
let wake: (() => void) | null = null;

/** The WebView URL of the phone's copy of a heavy file ("3d/saad.glb"), or undefined while it is not here yet. */
export const localAssetUrl = (rel: string): string | undefined => local.get(rel);

/** Are all of these files on the phone? */
export const haveAssets = (rels: string[]): boolean => rels.every((r) => local.has(r));

/** The heavy files of one 3D model: "saad" -> its GLB and all its face textures, from the manifest. */
export function modelFiles(model: string): string[] {
  const all = manifest ? Object.keys(manifest.files) : [...local.keys()];
  return all.filter((r) => r === `3d/${model}.glb` || r.startsWith(`3d/faces/${model}-face-`));
}

/** Is everything a model needs on the phone? False while its files are unknown or still downloading. */
export function modelReady(model: string): boolean {
  const files = modelFiles(model);
  return files.some((f) => f.endsWith(".glb")) && haveAssets(files);
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async (bytes: Uint8Array) => hex(await crypto.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer));

/** Reads what the phone already has (call once at startup; quick, no network). */
export async function loadLocal(env: AssetEnv): Promise<void> {
  const idx = await readIndex(env.fs);
  for (const [rel] of Object.entries(idx.files)) {
    if (await env.fs.size(`${ASSET_DIR}/${rel}`) > 0) local.set(rel, await env.fs.url(`${ASSET_DIR}/${rel}`));
  }
}

async function readIndex(fs: AssetFs): Promise<LocalIndex> {
  try { const t = await fs.read(INDEX); return t ? (JSON.parse(t) as LocalIndex) : { files: {} }; } catch { return { files: {} }; }
}

/** Waits until online and not saving data; woken early by nudgeAssets(). */
async function waitForNetwork(env: AssetEnv): Promise<void> {
  while (!env.online() || env.saveData()) {
    await Promise.race([env.sleep(30_000), new Promise<void>((ok) => { wake = ok; })]);
  }
}

/** Back online, data saver off, app back in front: try at once instead of waiting out a pause. */
export function nudgeAssets(): void { const w = wake; wake = null; w?.(); }

/** One file, resumed from its .part, verified, then moved into place. */
async function downloadFile(env: AssetEnv, rel: string, want: { size: number; sha256: string }): Promise<boolean> {
  const part = `${ASSET_DIR}/.part/${rel}`;
  let have = await env.fs.size(part);
  if (have > want.size) { await env.fs.remove(part); have = 0; }
  let fails = 0;
  while (have < want.size) {
    await waitForNetwork(env);
    const end = Math.min(want.size, have + PIECE) - 1;
    try {
      const r = await env.fetch(`${env.remote}${rel}?v=${want.sha256.slice(0, 12)}`, { headers: { Range: `bytes=${have}-${end}` }, cache: "no-store" });
      if (r.status === 200 && have > 0) { await env.fs.remove(part); have = 0; }   // the server ignored Range: start over
      if (r.status !== 206 && r.status !== 200) throw new Error(`HTTP ${r.status}`);
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (!bytes.length) throw new Error("empty piece");
      await env.fs.append(part, bytes);
      have += bytes.length;
      fails = 0;
    } catch {
      await env.sleep(RETRY_MS[Math.min(fails++, RETRY_MS.length - 1)]);
    }
  }
  const got = await sha256(await env.fs.readBytes(part));
  if (got !== want.sha256) { await env.fs.remove(part); return false; }
  await env.fs.move(part, `${ASSET_DIR}/${rel}`);
  return true;
}

/** Fetches the website's manifest (retrying while offline), then every file the phone lacks, two at a time. */
async function sync(env: AssetEnv): Promise<void> {
  let m: AssetManifest | null = null;
  for (let fails = 0; !m; ) {
    await waitForNetwork(env);
    try {
      const r = await env.fetch(`${env.remote}${ASSET_MANIFEST}`, { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      m = (await r.json()) as AssetManifest;
    } catch { await env.sleep(RETRY_MS[Math.min(fails++, RETRY_MS.length - 1)]); }
  }
  manifest = m;
  const idx = await readIndex(env.fs);
  // files the website no longer has, or that changed: forget the old copy
  for (const rel of Object.keys(idx.files)) {
    if (m.files[rel]?.sha256 !== idx.files[rel]) { local.delete(rel); delete idx.files[rel]; await env.fs.remove(`${ASSET_DIR}/${rel}`); }
  }
  await env.fs.write(INDEX, JSON.stringify(idx));
  const todo = Object.entries(m.files).filter(([rel]) => !idx.files[rel]);
  const next = async () => {
    for (let job = todo.shift(); job; job = todo.shift()) {
      const [rel, want] = job;
      let ok = false;
      for (let tries = 0; !ok && tries < 3; tries++) ok = await downloadFile(env, rel, want);
      if (!ok) continue;                      // a file that keeps failing its hash: tried again on the next open
      idx.files[rel] = want.sha256;
      await env.fs.write(INDEX, JSON.stringify(idx));
      local.set(rel, await env.fs.url(`${ASSET_DIR}/${rel}`));
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("barfi:asset", { detail: rel }));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, next));
}

/** Starts (once) the background download. Never throws; never awaited by the app. */
export function syncAssets(env: AssetEnv): Promise<void> {
  if (!running) running = sync(env).catch(() => undefined).finally(() => { running = null; });
  return running;
}

/** Tests only. */
export function resetAssets(): void { local.clear(); manifest = null; running = null; wake = null; }

/** The real environment inside the Android app: Capacitor Filesystem (Directory.Data) and the public website. */
export async function nativeAssetEnv(): Promise<AssetEnv> {
  const [{ Filesystem, Directory, Encoding }, { Capacitor }, { PUBLIC_SITE }, { useNet }] = await Promise.all([
    import("@capacitor/filesystem"), import("@capacitor/core"), import("./platform"), import("./net"),
  ]);
  const D = Directory.Data;
  const b64 = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const fs: AssetFs = {
    async read(path) { try { return (await Filesystem.readFile({ path, directory: D, encoding: Encoding.UTF8 })).data as string; } catch { return null; } },
    async write(path, text) { await Filesystem.writeFile({ path, directory: D, data: text, encoding: Encoding.UTF8, recursive: true }); },
    async size(path) { try { return (await Filesystem.stat({ path, directory: D })).size; } catch { return 0; } },
    async append(path, bytes) {
      if (await fs.size(path) === 0) await Filesystem.writeFile({ path, directory: D, data: b64(bytes), recursive: true });
      else await Filesystem.appendFile({ path, directory: D, data: b64(bytes) });
    },
    async readBytes(path) { const d = (await Filesystem.readFile({ path, directory: D })).data; return typeof d === "string" ? unb64(d) : new Uint8Array(await d.arrayBuffer()); },
    async move(from, to) {
      await fs.remove(to);
      await Filesystem.mkdir({ path: to.replace(/\/[^/]*$/, ""), directory: D, recursive: true }).catch(() => undefined);
      await Filesystem.rename({ from, to, directory: D, toDirectory: D });
    },
    async remove(path) { await Filesystem.deleteFile({ path, directory: D }).catch(() => undefined); },
    async url(path) { return Capacitor.convertFileSrc((await Filesystem.getUri({ path, directory: D })).uri); },
  };
  const conn = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return {
    fs, fetch: (...a) => fetch(...a), remote: PUBLIC_SITE,
    online: () => useNet.getState().online && navigator.onLine !== false,
    saveData: () => !!conn()?.saveData,
    sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)),
  };
}
