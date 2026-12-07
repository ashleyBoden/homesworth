import { useEffect, useLayoutEffect, useRef } from "react";

// Gap between the bottom of the target and the top of the keyboard.
const GAP_BELOW = 12;
// Never scroll the top of the target closer than this to the top of the screen.
const GAP_ABOVE = 8;

// While `active` (e.g. an input inside `targetRef` is focused) and an
// on-screen keyboard is open, scroll the page only as far as needed so the
// target sits just above the keyboard. Uses the visualViewport API for the
// real visible height rather than guessing a keyboard height.
//
// Pass `deps` that change the target's size (e.g. the number of suggestions)
// so it is re-aligned when it grows or shrinks.
export default function useKeepAboveKeyboard(targetRef, { active, deps = [] }) {
  const alignRef = useRef(() => {});

  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!active || !vv) return undefined;

    const align = () => {
      const el = targetRef.current;
      if (!el) return;

      // The layout viewport doesn't shrink for the keyboard; the visual one does.
      const keyboard = Math.max(0, root.clientHeight - vv.height - vv.offsetTop);
      const zoomed = Math.abs(vv.scale - 1) > 0.01;
      if (keyboard < 1 || zoomed) {
        root.style.removeProperty("--keyboard-inset");
        return;
      }

      // Give short pages enough room to scroll.
      root.style.setProperty("--keyboard-inset", `${Math.round(keyboard)}px`);

      const rect = el.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      const bottom = rect.bottom + window.scrollY;

      // Where the top of the visible area should be: the target's bottom just
      // above the keyboard, but never past the target's own top, and never
      // above the top of the page. Working from page coordinates means we also
      // undo the browser over-scrolling the focused input.
      const wanted = Math.max(
        0,
        Math.min(bottom + GAP_BELOW - vv.height, top - GAP_ABOVE),
      );
      const delta = wanted - vv.pageTop;
      if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: "instant" });
    };

    alignRef.current = align;
    // Wait a frame so the padding above has been applied before scrolling.
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(align);
    };

    vv.addEventListener("resize", schedule);
    // Re-measure if the keyboard is already up (e.g. moving between inputs).
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", schedule);
      alignRef.current = () => {};
      root.style.removeProperty("--keyboard-inset");
    };
  }, [active, targetRef]);

  // The target changed size (suggestions appeared or went away).
  useLayoutEffect(() => {
    alignRef.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
