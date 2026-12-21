// The live width of an element (ResizeObserver), for layouts that depend on the space a block really has rather
// than the window: the admin table becomes cards in a narrow column, charts draw at their real pixel width.
import { useLayoutEffect, useRef, useState } from "react";

export function useWidth<T extends HTMLElement>(fallback = 360): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(fallback);
  // measured before paint, so a phone never flashes the wide layout first
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW((old) => { const n = Math.round(el.clientWidth); return n > 0 && n !== old ? n : old; });
    read();
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
