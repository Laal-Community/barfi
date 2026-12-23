// The Python IDE of the software engineering course's Python sub-course: write a program, give it input, run it in
// real Python (Pyodide in a worker, shipped with the app, so it works offline once loaded) and read its output.
// Files are kept on the device. Old WebViews with no module workers fall back to Barfi's small built-in interpreter.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon, useLang } from "../components/ui";
import { runPython } from "../lib/pyrun";
import { tier } from "../lib/haptics";
import { useBack } from "../lib/back";
import { highlight } from "./highlight";
import { EXAMPLES } from "./examples";
import "./ide.css";

const TEXT = {
  fa: {
    title: "محیط کدنویسی Python", back: "بازگشت", run: "اجرا", stop: "توقف", clear: "پاک کردن", input: "ورودی برنامه",
    inputHint: "هر خط جواب یک input() است", output: "خروجی", examples: "نمونه‌ها", newFile: "فایل تازه", del: "حذف فایل",
    loading: "Python آماده می‌شود…", ready: "Python 3 آماده است", running: "در حال اجرا…", lite: "Python ساده (بدون اینترنت اول)",
    empty: "برای دیدن خروجی، «اجرا» را بزن.", timeout: "برنامه بیش از ۱۰ ثانیه طول کشید و متوقف شد (شاید یک حلقهٔ بی‌پایان؟).",
    finished: "برنامه تمام شد.", firstLoad: "بار اول Python را آماده می‌کنم؛ چند ثانیه صبر کن.",
    liteNote: "این دستگاه Python کامل را اجرا نمی‌کند؛ نسخهٔ سادهٔ برفی فقط print، متغیر، شرط، حلقه، فهرست و تابع را می‌شناسد.",
    confirmDel: "این فایل حذف شود؟", rename: "نام فایل",
  },
  ps: {
    title: "د Python د کوډ لیکلو چاپېریال", back: "شاته", run: "چلول", stop: "درول", clear: "پاکول", input: "د پروګرام ننوت",
    inputHint: "هره کرښه د یوه input() ځواب دی", output: "پایله", examples: "بېلګې", newFile: "نوې فایل", del: "فایل ړنګول",
    loading: "Python چمتو کېږي…", ready: "Python 3 چمتو دی", running: "چلېږي…", lite: "ساده Python",
    empty: "د پایلې لیدو لپاره «چلول» ووهه.", timeout: "پروګرام له ۱۰ ثانیو ډېر ونیول او ودرول شو (ښايي نه ختمېدونکې حلقه وي؟).",
    finished: "پروګرام پای ته ورسېد.", firstLoad: "لومړی ځل Python چمتو کوم؛ څو ثانیې صبر وکړه.",
    liteNote: "دا وسیله بشپړ Python نه چلوي؛ د برفي ساده نسخه یوازې print، متغیر، شرط، حلقه، لړلیک او فنکشن پېژني.",
    confirmDel: "دا فایل ړنګ شي؟", rename: "د فایل نوم",
  },
};

interface File { name: string; code: string }
const FILES_KEY = "barfi-ide-files", ACTIVE_KEY = "barfi-ide-active", INPUT_KEY = "barfi-ide-input";
const TIME_LIMIT = 10_000;
const KEYS = ["⇥", ":", "(", ")", "[", "]", "{", "}", '"', "'", "=", "+", "-", "*", "/", "<", ">", "#", "_", ".", ","];

function loadFiles(): File[] {
  try { const f = JSON.parse(localStorage.getItem(FILES_KEY) ?? "null"); if (Array.isArray(f) && f.length) return f; } catch { /* first time */ }
  return [{ name: "main.py", code: EXAMPLES[0].code }];
}
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch { /* full or private */ } };

type Line = { stream: "out" | "err" | "info"; text: string };
type Status = "idle" | "loading" | "ready" | "running" | "lite";

/** Whether this browser can run Pyodide: WebAssembly and module workers (Chrome 80+). */
function canRunFull(): boolean {
  if (typeof WebAssembly !== "object" || typeof Worker !== "function") return false;
  try {
    let supports = false;
    const opts = { get type() { supports = true; return "module" as const; } };
    new Worker("data:,", opts).terminate();
    return supports;
  } catch { return false; }
}

export default function PythonIDE({ onBack }: { onBack(): void }) {
  const lang = useLang(), x = TEXT[lang === "ps" ? "ps" : "fa"];
  useBack(true, onBack);
  const [files, setFiles] = useState<File[]>(loadFiles);
  const [active, setActive] = useState(() => { try { return Number(localStorage.getItem(ACTIVE_KEY) ?? 0) || 0; } catch { return 0; } });
  const file = files[Math.min(active, files.length - 1)];
  const [stdin, setStdin] = useState(() => { try { return localStorage.getItem(INPUT_KEY) ?? ""; } catch { return ""; } });
  const [out, setOut] = useState<Line[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [examples, setExamples] = useState(false);
  const full = useMemo(canRunFull, []);
  const worker = useRef<Worker | null>(null);
  const runId = useRef(0);
  const timer = useRef(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const pre = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);

  useEffect(() => { save(FILES_KEY, files); }, [files]);
  useEffect(() => { save(ACTIVE_KEY, String(active)); }, [active]);
  useEffect(() => { save(INPUT_KEY, stdin); }, [stdin]);
  useEffect(() => { consoleRef.current?.scrollTo({ top: consoleRef.current.scrollHeight }); }, [out]);

  const indexURL = useMemo(() => new URL(`${import.meta.env.BASE_URL}pyodide/`, window.location.href).href, []);
  const spawn = useCallback(() => {
    const w = new Worker(new URL("./py.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent) => {
      const m = e.data as { type: string; id?: number; stream?: "out" | "err"; text?: string; ok?: boolean; error?: string };
      if (m.type === "ready") setStatus((s) => (s === "loading" ? "ready" : s));
      else if (m.type === "fail") { setStatus("lite"); worker.current?.terminate(); worker.current = null; }
      else if (m.id !== runId.current) return;
      else if (m.type === "out") setOut((o) => [...o, { stream: m.stream!, text: m.text! }]);
      else if (m.type === "done") {
        window.clearTimeout(timer.current);
        setOut((o) => [...o, ...(m.ok ? [{ stream: "info" as const, text: x.finished }] : [{ stream: "err" as const, text: m.error ?? "Error" }])]);
        setStatus("ready");
        tier.selection();
      }
    };
    w.onerror = () => { setStatus("lite"); w.terminate(); if (worker.current === w) worker.current = null; };
    w.postMessage({ type: "load", indexURL });
    worker.current = w;
    return w;
  }, [indexURL, x.finished]);

  // Start Python as soon as the IDE opens, so the first run is quick.
  useEffect(() => {
    if (!full) { setStatus("lite"); return; }
    setStatus("loading");
    spawn();
    return () => { worker.current?.terminate(); worker.current = null; window.clearTimeout(timer.current); };
  }, [full, spawn]);

  const setCode = (code: string) => setFiles((fs) => fs.map((f, i) => (i === Math.min(active, fs.length - 1) ? { ...f, code } : f)));

  const run = () => {
    tier.selection();
    const lines = stdin.split("\n").filter((l, i, a) => l !== "" || i < a.length - 1);
    if (status === "lite" || !worker.current) {
      if (status !== "lite") return;
      const r = runPython(file.code);
      setOut([{ stream: "info", text: x.liteNote }, ...(r.output ? [{ stream: "out" as const, text: r.output }] : []),
        ...(r.ok ? [{ stream: "info" as const, text: x.finished }] : [{ stream: "err" as const, text: `${r.error?.kind}: ${r.error?.message} (line ${r.error?.line})` }])]);
      return;
    }
    const id = ++runId.current;
    setOut(status === "loading" ? [{ stream: "info", text: x.firstLoad }] : []);
    setStatus("running");
    worker.current.postMessage({ type: "run", id, code: file.code, stdin: lines, indexURL });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (runId.current !== id) return;
      worker.current?.terminate();
      setOut((o) => [...o, { stream: "err", text: x.timeout }]);
      setStatus("loading");
      spawn();
    }, TIME_LIMIT + (status === "loading" ? 20_000 : 0));
  };
  const stop = () => {
    runId.current++;
    window.clearTimeout(timer.current);
    worker.current?.terminate();
    setStatus("loading");
    spawn();
  };

  // ---------- editing ----------
  const insert = (text: string, select = 0) => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const next = value.slice(0, a) + text + value.slice(b);
    setCode(next);
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + text.length - select; });
  };
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") { e.preventDefault(); insert("    "); return; }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); return; }
    if (e.key === "Enter") {
      const el = e.currentTarget, before = el.value.slice(0, el.selectionStart);
      const lineStart = before.lastIndexOf("\n") + 1, cur = before.slice(lineStart);
      const indent = /^\s*/.exec(cur)![0] + (/:\s*(#.*)?$/.test(cur) ? "    " : "");
      e.preventDefault();
      insert("\n" + indent);
    }
  };
  const key = (k: string) => {
    tier.selection();
    if (k === "⇥") insert("    ");
    else if (k === "(" || k === "[" || k === "{") insert(k + { "(": ")", "[": "]", "{": "}" }[k], 1);
    else if (k === '"' || k === "'") insert(k + k, 1);
    else insert(k);
  };
  const sync = () => {
    const el = area.current;
    if (!el) return;
    if (pre.current) { pre.current.scrollTop = el.scrollTop; pre.current.scrollLeft = el.scrollLeft; }
    if (gutter.current) gutter.current.scrollTop = el.scrollTop;
  };

  const lineCount = file.code.split("\n").length;
  const html = useMemo(() => highlight(file.code) + "\n", [file.code]);

  const addFile = () => {
    let n = files.length + 1, name = `file${n}.py`;
    while (files.some((f) => f.name === name)) name = `file${++n}.py`;
    setFiles([...files, { name, code: "" }]);
    setActive(files.length);
  };
  const delFile = () => {
    if (files.length < 2 || !window.confirm(x.confirmDel)) return;
    setFiles(files.filter((_, i) => i !== active));
    setActive(0);
  };
  const rename = (i: number) => {
    const name = window.prompt(x.rename, files[i].name)?.trim();
    if (!name) return;
    setFiles(files.map((f, j) => (j === i ? { ...f, name: /\.py$/.test(name) ? name : `${name}.py` } : f)));
  };

  const busy = status === "running";
  return (
    <div className="ide">
      <header className="ide-top">
        <button className="ide-icon-btn" onClick={onBack} aria-label={x.back}><Icon name="close" /></button>
        <div className="ide-title"><strong>{x.title}</strong>
          <span className={`ide-status s-${status}`}><i />{status === "loading" ? x.loading : status === "running" ? x.running : status === "lite" ? x.lite : x.ready}</span></div>
        <button className="ide-chip" onClick={() => setExamples((v) => !v)} aria-expanded={examples}>{x.examples}</button>
      </header>

      {examples && (
        <div className="ide-examples" role="menu">
          {EXAMPLES.map((ex) => (
            <button key={ex.id} role="menuitem" onClick={() => { setCode(ex.code); if (ex.input) setStdin(ex.input); setExamples(false); setOut([]); }}>
              <strong>{ex.title[lang === "ps" ? "ps" : "fa"]}</strong><small dir="ltr">{ex.code.split("\n")[0]}</small>
            </button>
          ))}
        </div>
      )}

      <div className="ide-tabs" dir="ltr">
        {files.map((f, i) => (
          <button key={f.name + i} className={`ide-tab ${i === active ? "active" : ""}`} onClick={() => setActive(i)} onDoubleClick={() => rename(i)}>{f.name}</button>
        ))}
        <button className="ide-tab add" onClick={addFile} aria-label={x.newFile}>+</button>
        {files.length > 1 && <button className="ide-tab del" onClick={delFile} aria-label={x.del}><Icon name="close" /></button>}
      </div>

      <div className="ide-editor" dir="ltr">
        <div className="ide-gutter" ref={gutter} aria-hidden="true">{Array.from({ length: lineCount }, (_, i) => <span key={i}>{i + 1}</span>)}</div>
        <div className="ide-code">
          <pre ref={pre} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
          <textarea ref={area} value={file.code} onChange={(e) => setCode(e.target.value)} onKeyDown={onKey} onScroll={sync}
            spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" wrap="off" aria-label={file.name} />
        </div>
      </div>

      <div className="ide-keys" dir="ltr">
        {KEYS.map((k) => <button key={k} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => key(k)}>{k}</button>)}
      </div>

      <div className="ide-run-row">
        {busy
          ? <button className="btn danger ide-run" onClick={stop}>■ {x.stop}</button>
          : <button className="btn primary ide-run" onClick={run}>▶ {x.run}</button>}
        <button className="btn ide-clear" onClick={() => setOut([])}>{x.clear}</button>
      </div>

      <label className="ide-input"><span>{x.input} <small>{x.inputHint}</small></span>
        <textarea value={stdin} onChange={(e) => setStdin(e.target.value)} rows={2} dir="auto" spellCheck={false} />
      </label>

      <section className="ide-console" aria-live="polite" aria-label={x.output}>
        <h3>{x.output}</h3>
        <div ref={consoleRef} className="ide-console-body" dir="ltr">
          {out.length === 0 ? <p className="ide-empty" dir="rtl">{x.empty}</p>
            : out.map((l, i) => <pre key={i} className={`ln ${l.stream}`} dir={l.stream === "info" ? "rtl" : "ltr"}>{l.text}</pre>)}
        </div>
      </section>
    </div>
  );
}
