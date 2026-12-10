import { useCallback, useLayoutEffect, useRef, useState } from "react";

// Whether an element's text fits its width at its normal font size. Returns a
// callback ref and the flag; re-checked after every render and whenever the
// element resizes. Callers shrink the text one step while the flag is false.
//
// The width the text needs is measured only while it's at the normal size (it
// would read smaller once shrunk) and remembered, so the flag can turn back to
// true when there's room again (e.g. after rotating the phone).
export default function useFitsWidth() {
  const [fits, setFits] = useState(true);
  const element = useRef(null);
  const needed = useRef({ text: null, width: 0 });

  const check = useCallback(() => {
    const el = element.current;
    if (!el) return;
    const text = el.textContent;
    const normalSize = !el.dataset.shrunk;
    if (normalSize) {
      needed.current = { text, width: el.scrollWidth };
    } else if (needed.current.text !== text) {
      // New text while shrunk: back to the normal size to measure it.
      setFits(true);
      return;
    }
    setFits(needed.current.width <= el.clientWidth);
  }, []);

  const ref = useCallback(
    (el) => {
      element.current = el;
      if (!el) return undefined;
      const resize = new ResizeObserver(check);
      resize.observe(el);
      return () => resize.disconnect();
    },
    [check],
  );

  // After each render, in case the text changed. setFits with an unchanged
  // value doesn't re-render, so this settles.
  useLayoutEffect(check);

  return [ref, fits];
}
