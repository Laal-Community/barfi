// Keyboard: Escape closes the dialog or sheet on top (launch checklist, keyboard navigation). Each dialog that can be
// closed calls this while it is open; only the newest one handles the key, so one press closes one layer.
import { useEffect, useRef } from "react";

const stack: number[] = [];
let next = 1;

export function useEscape(active: boolean, onEscape: () => void): void {
  const ref = useRef(onEscape);
  ref.current = onEscape;
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const id = next++;
    stack.push(id);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || stack[stack.length - 1] !== id) return;
      e.preventDefault();
      ref.current();
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); const i = stack.indexOf(id); if (i >= 0) stack.splice(i, 1); };
  }, [active]);
}
