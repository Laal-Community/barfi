// A row of the course language's own letters above a typed answer: German ä ö ü ß (Ä Ö Ü with the shift key), Turkish
// ç ğ ı İ ö ş ü (Ç Ğ I İ Ö Ş Ü with the shift key). Shown only in those two courses. A key
// types its letter where the cursor is (replacing a selection) and keeps the keyboard open: the button never takes
// the focus from the answer field.
import { useState, type RefObject } from "react";
import { useDe } from "../i18n/german";
import { useStore } from "../store";
import "../german.css";

export const UMLAUTS = ["ä", "ö", "ü", "ß"] as const;
export const UMLAUTS_UPPER = ["Ä", "Ö", "Ü"] as const;
/** Turkish letters a keyboard without them lacks: dotless ı and dotted capital İ included (İ is the capital of i). */
export const TURKISH_KEYS = ["ç", "ğ", "ı", "İ", "ö", "ş", "ü"] as const;
export const TURKISH_KEYS_UPPER = ["Ç", "Ğ", "I", "İ", "Ö", "Ş", "Ü"] as const;
/** Each course with letter keys: its letters, their capitals, and its language for the buttons' lang attribute. */
export const LETTER_KEYS: Readonly<Record<string, { lower: readonly string[]; upper: readonly string[]; lang: string }>> = {
  de: { lower: UMLAUTS, upper: UMLAUTS_UPPER, lang: "de" },
  tr: { lower: TURKISH_KEYS, upper: TURKISH_KEYS_UPPER, lang: "tr" },
};
/** Whether the course being taken shows letter keys above typed answers (German, Turkish). */
export const useLetterKeys = () => useStore((s) => s.course) in LETTER_KEYS;

/** The text after typing `key` into `value` over the selection [start, end), and where the cursor goes. */
export function insertAt(value: string, key: string, start: number | null, end: number | null): { value: string; caret: number } {
  const s = Math.max(0, Math.min(start ?? value.length, value.length));
  const e = Math.max(s, Math.min(end ?? s, value.length));
  return { value: value.slice(0, s) + key + value.slice(e), caret: s + key.length };
}

/** The letter keys of the course being taken (`course` overrides it; German when the course has none). */
export function UmlautKeys({ input, onInsert, disabled, course }: {
  input: RefObject<HTMLInputElement | null>; onInsert(value: string): void; disabled?: boolean; course?: string;
}) {
  const d = useDe();
  const current = useStore((s) => s.course);
  const set = LETTER_KEYS[course ?? current] ?? LETTER_KEYS.de;
  const [upper, setUpper] = useState(false);
  const keys: readonly string[] = upper ? set.upper : set.lower;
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
        <button key={k} type="button" disabled={disabled} aria-label={d.insertKey(k)} lang={set.lang}
          onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => type(k)}>{k}</button>
      ))}
      <button type="button" className="shift" disabled={disabled} aria-pressed={upper} aria-label={d.shiftKeys}
        onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => setUpper((u) => !u)}>⇧</button>
    </div>
  );
}
