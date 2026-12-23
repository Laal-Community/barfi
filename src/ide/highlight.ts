// Python syntax colours for the IDE's editor: one pass over the source with a single regular expression, escaped HTML.
const KW = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case".split(" "));
const BUILTIN = new Set("print input len range int float str bool list dict set tuple type sum min max abs round sorted reversed enumerate zip map filter open isinstance super self any all ord chr".split(" "));
const RE = /(#[^\n]*)|([fFrRbB]?(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(@[A-Za-z_.]+)/g;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function highlight(src: string): string {
  let out = "", last = 0;
  for (const m of src.matchAll(RE)) {
    out += esc(src.slice(last, m.index));
    const [t, comment, str, num, name, deco] = m;
    const cls = comment ? "c" : str ? "s" : num ? "n" : deco ? "d" : name && KW.has(name) ? "k" : name && BUILTIN.has(name) ? "b"
      : name && src[m.index! + t.length] === "(" ? "f" : "";
    out += cls ? `<span class="t-${cls}">${esc(t)}</span>` : esc(t);
    last = m.index! + t.length;
  }
  return out + esc(src.slice(last));
}
