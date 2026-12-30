// node scripts/update-laal-font.mjs [tag]            the web font from a Laal release (default: the latest release)
// node scripts/update-laal-font.mjs --from <dir>     the web font from a laal-font checkout (fonts/LaalLite-Regular.woff2),
//                                                    e.g. a pull request's build that has no release yet
//
// Copies Laal Lite (https://github.com/Laal-Community/laal-font), the small edition of the Dari font that underlines
// spelling mistakes (60,000 of them in about 350 KB, the edition Laal recommends), into public/fonts/laal/:
// LaalLite-Regular.woff2, its licence (OFL-Laal.txt) and laal-font.json (version, edition, source, size, SHA-256).
// src/laal.css serves it as the font family "Laal". Typed Dari answers use it (src/laal.css, src/lib/laal.ts). The file keeps its address, so nothing else
// changes: the service worker precaches it by content and Vercel revalidates /fonts on every visit.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";

const REPO = "Laal-Community/laal-font";
const FILE = "LaalLite-Regular.woff2";
const OUT = new URL("../public/fonts/laal/", import.meta.url);
const args = process.argv.slice(2);
const from = args.includes("--from") ? args[args.indexOf("--from") + 1] : null;
const tag = from ? null : args.find((a) => !a.startsWith("--")) ?? null;

const get = async (url, as = "buffer") => {
  const res = await fetch(url, { headers: { "User-Agent": "barfi-update-laal-font", Accept: as === "json" ? "application/vnd.github+json" : "*/*" } });
  if (!res.ok) throw new Error(`${url}: ${res.status} ${res.statusText}`);
  return as === "json" ? res.json() : Buffer.from(await res.arrayBuffer());
};

let woff2, licence, version, source;
if (from) {
  woff2 = readFileSync(join(from, "fonts", FILE));
  licence = readFileSync(join(from, "OFL.txt"));
  version = existsSync(join(from, "VERSION")) ? readFileSync(join(from, "VERSION"), "utf8").trim() : "local";
  source = `local checkout (${version}), not a release`;
} else {
  const rel = await get(`https://api.github.com/repos/${REPO}/releases/${tag ? `tags/${tag}` : "latest"}`, "json");
  const asset = rel.assets.find((a) => a.name === FILE);
  if (!asset) throw new Error(`${rel.tag_name} has no ${FILE}`);
  woff2 = await get(asset.browser_download_url);
  licence = await get(`https://raw.githubusercontent.com/${REPO}/${rel.tag_name}/OFL.txt`);
  version = rel.tag_name.replace(/^v/, "");
  source = asset.browser_download_url;
}
// A woff2 file starts with "wOF2".
if (woff2.subarray(0, 4).toString("latin1") !== "wOF2") throw new Error("not a woff2 file");

mkdirSync(OUT, { recursive: true });
writeFileSync(new URL(FILE, OUT), woff2);
// The full edition from older versions of this script.
rmSync(new URL("Laal-Regular.woff2", OUT), { force: true });
writeFileSync(new URL("OFL-Laal.txt", OUT), licence);
const meta = { version, edition: "lite", source, bytes: woff2.length, sha256: createHash("sha256").update(woff2).digest("hex") };
writeFileSync(new URL("laal-font.json", OUT), JSON.stringify(meta, null, 2) + "\n");
console.log(`✓ Laal Lite ${version}: public/fonts/laal/${FILE} (${(woff2.length / 1024).toFixed(0)} KB)`);
