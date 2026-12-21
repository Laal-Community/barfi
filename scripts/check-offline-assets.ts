// node scripts/check-offline-assets.ts [dir] [--android]
// Fails when a built bundle (default: the Android app's, android/app/src/main/assets/public) is missing what the
// launch splash needs offline, ships a character file that should download after install, or loads any asset from
// another site or a CDN (src/build/offlineAssets.ts). Run by CI after `npm run build:android`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { checkBundle } from "../src/build/offlineAssets.ts";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--")) ?? "android/app/src/main/assets/public";
const android = args.includes("--android");
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const files = walk(dir).map((f) => relative(dir, f).split(sep).join("/"));
const problems = checkBundle(files, (rel) => readFileSync(join(dir, rel), "utf8"), { android });
const mb = (files.reduce((a, f) => a + statSync(join(dir, f)).size, 0) / 1048576).toFixed(1);
if (problems.length) {
  for (const p of problems) console.error(`✗ ${p.file}: ${p.problem}`);
  console.error(`${problems.length} problem(s) in ${dir} (${files.length} files, ${mb} MB)`);
  process.exit(1);
}
console.log(`✓ ${dir}: ${files.length} files, ${mb} MB; the splash plays offline, no remote asset URLs${android ? ", no character 3D in the bundle" : ""}`);
