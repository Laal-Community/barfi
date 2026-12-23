// A row of German letters above a typed answer (German course only): ä ö ü ß, and Ä Ö Ü with the shift key. A key
// types its letter where the cursor is (replacing a selection) and keeps the keyboard open: the button never takes
// the focus from the answer field.
import { useState, type RefObject } from "react";
import { useDe } from "../i18n/german";
import "../german.css";

export const UMLAUTS = ["ä", "ö", "ü", "ß"] as const;
export const UMLAUTS_UPPER = ["Ä", "Ö", "Ü"] as const;

/** The text after typing `key` into `value` over the selection [start, end), and where the cursor goes. */
export function insertAt(value: string, key: string, start: number | null, end: number | null): { value: string; caret: number } {
  const s = Math.max(0, Math.min(start ?? value.length, value.length));
  const e = Math.max(s, Math.min(end ?? s, value.length));
  return { value: value.slice(0, s) + key + value.slice(e), caret: s + key.length };
}

export function UmlautKeys({ input, onInsert, disabled }: {
  input: RefObject<HTMLInputElement | null>; onInsert(value: string): void; disabled?: boolean;
}) {
  const d = useDe();
  const [upper, setUpper] = useState(false);
  const keys: readonly string[] = upper ? UMLAUTS_UPPER : UMLAUTS;
  const type = (k: string) => {
    const el = input.current;
    if (!el || el.disabled) return;
    const r = insertAt(el.value, k, el.selectionStart, el.selectionEnd);
    onInsert(r.value);
    // After React has written the new value, put the cursor right after the letter.
    (typeof requestAnimationFrame === "function" ? requestAnimationFrame : (f: () => void) => setTimeout(f, 0))(() => { try { el.focus({ preventScroll: true }); el.setSelectionRange(r.caret, r.caret); } catch { /* field gone */ } });
    if (upper) setUpper(false);
  };
  return (
    <div className="umlaut-keys" role="group" aria-label={d.umlautKeys} data-testid="umlaut-keys">
      {keys.map((k) => (
        <button key={k} type="button" disabled={disabled} aria-label={d.insertKey(k)} lang="de"
          onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => type(k)}>{k}</button>
      ))}
      <button type="button" className="shift" disabled={disabled} aria-pressed={upper} aria-label={d.shiftKeys}
        onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => setUpper((u) => !u)}>⇧</button>
    </div>
  );
}
