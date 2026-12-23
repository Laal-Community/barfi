// Runs the learner's Python in real CPython (Pyodide, from the app's own /pyodide/ files) off the main thread.
// Messages in:  { type: "run", id, code, stdin }  (stdin: the lines input() reads, in order)
// Messages out: { type: "ready" } once Python has loaded, { type: "out", id, stream, text } for printed text,
//               { type: "done", id, ok, error? } when the program ends. The page kills the worker for a program that
//               runs too long (an endless loop) and starts a new one.
const ctx = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: MessageEvent) => void) | null };

interface Py {
  runPythonAsync(code: string): Promise<unknown>;
  setStdout(o: { batched: (s: string) => void }): void;
  setStderr(o: { batched: (s: string) => void }): void;
  setStdin(o: { stdin: () => string | undefined | null }): void;
  globals: { get(name: string): unknown; set(name: string, v: unknown): void };
}

let pyPromise: Promise<Py> | null = null;

function load(indexURL: string): Promise<Py> {
  if (!pyPromise) {
    pyPromise = (async () => {
      const mod = (await import(/* @vite-ignore */ `${indexURL}pyodide.mjs`)) as { loadPyodide(o: { indexURL: string; fullStdLib?: boolean }): Promise<Py> };
      const py = await mod.loadPyodide({ indexURL });
      ctx.postMessage({ type: "ready" });
      return py;
    })();
  }
  return pyPromise;
}

ctx.onmessage = async (e: MessageEvent) => {
  const m = e.data as { type: string; id?: number; code?: string; stdin?: string[]; indexURL?: string };
  const indexURL = m.indexURL!; // the page sends where its /pyodide/ files are
  if (m.type === "load") { try { await load(indexURL); } catch (err) { ctx.postMessage({ type: "fail", error: String(err) }); } return; }
  if (m.type !== "run") return;
  const id = m.id!;
  let py: Py;
  try { py = await load(indexURL); } catch (err) { ctx.postMessage({ type: "fail", error: String(err) }); return; }
  const lines = [...(m.stdin ?? [])];
  py.setStdout({ batched: (text) => ctx.postMessage({ type: "out", id, stream: "out", text }) });
  py.setStderr({ batched: (text) => ctx.postMessage({ type: "out", id, stream: "err", text }) });
  // input(): the next line from the input box; when there are no more lines, an EOFError like a real terminal.
  py.setStdin({ stdin: () => (lines.length ? lines.shift()! : null) });
  try {
    // A fresh namespace for every run, so one run's variables never leak into the next.
    py.globals.set("__barfi_src", m.code ?? "");
    await py.runPythonAsync(`exec(compile(__barfi_src, "main.py", "exec"), {"__name__": "__main__"})`);
    ctx.postMessage({ type: "done", id, ok: true });
  } catch (err) {
    // Keep only the learner's part of the traceback (from main.py on).
    const msg = String((err as Error)?.message ?? err);
    const i = msg.indexOf('File "main.py"');
    const tail = i >= 0 ? `Traceback (most recent call last):\n  ${msg.slice(i)}` : msg;
    ctx.postMessage({ type: "done", id, ok: false, error: tail.trim() });
  }
};
