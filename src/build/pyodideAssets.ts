// Ships Python (Pyodide: CPython compiled to WebAssembly) with the app for the Python IDE: its files are copied from
// node_modules/pyodide into public/pyodide before every dev server and build, so they come from the app's own origin
// (and inside the APK), never from a CDN. public/pyodide is not committed (see .gitignore).
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

/** The files Pyodide needs to start (no extra packages: the IDE runs the standard library only). */
export const PYODIDE_FILES = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];

export function copyPyodide(root: string): number {
  const from = join(root, "node_modules", "pyodide"), to = join(root, "public", "pyodide");
  if (!existsSync(from)) return 0;
  mkdirSync(to, { recursive: true });
  let n = 0;
  for (const f of PYODIDE_FILES) {
    const a = join(from, f), b = join(to, f);
    if (!existsSync(a)) continue;
    if (!existsSync(b) || statSync(b).size !== statSync(a).size) { copyFileSync(a, b); n++; }
  }
  return n;
}

export function pyodideAssets(): Plugin {
  return { name: "barfi-pyodide-assets", configResolved(c) { copyPyodide(c.root); } };
}
