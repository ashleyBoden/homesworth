import { useEffect } from "react";

// Gap between the bottom of the target and the top of the keyboard.
const GAP_BELOW = 12;
// Never scroll the top of the target closer than this to the top of the screen.
const GAP_ABOVE = 8;

// While `active` (e.g. an input inside `targetRef` is focused) and an
// on-screen keyboard is open, scroll the page only as far as needed so the
// target sits just above the keyboard. Uses the visualViewport API for the
// real visible height rather than guessing a keyboard height.
//
// Re-aligns whenever anything could have moved the target:
//  - the visible area changes size or scrolls (keyboard opening, iOS panning
//    the visual viewport, the browser clamping or revealing the caret),
//  - the target or the page changes height (suggestions appearing or going).
export default function useKeepAboveKeyboard(targetRef, { active }) {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const el = targetRef.current;
    if (!active || !vv || !el) return undefined;

    const align = () => {
      // The layout viewport doesn't shrink for the keyboard; the visual one
      // does. Panning (offsetTop) is not the keyboard, so leave it out.
      const keyboard = Math.max(0, root.clientHeight - vv.height);
      const zoomed = Math.abs(vv.scale - 1) > 0.01;
      if (keyboard < 1 || zoomed) {
        root.style.removeProperty("--keyboard-inset");
        return;
      }

      // Give short pages enough room to scroll.
      const inset = `${Math.round(keyboard)}px`;
      if (root.style.getPropertyValue("--keyboard-inset") !== inset) {
        root.style.setProperty("--keyboard-inset", inset);
      }

      // Measuring forces layout, so the padding above is already applied.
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
      // Our own scroll fires "scroll" again, which then finds nothing to do.
      if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: "instant" });
    };

    vv.addEventListener("resize", align);
    vv.addEventListener("scroll", align);
    // Scrolling the layout viewport doesn't always fire the visual viewport's
    // "scroll" (e.g. the browser clamping when the page gets shorter).
    window.addEventListener("scroll", align);
    // Runs before paint, so a change in height never shows in the wrong place.
    const observer = new ResizeObserver(align);
    observer.observe(el);
    observer.observe(document.body);

    // Also aligns straight away, e.g. when the keyboard is already up.
    align();

    return () => {
      vv.removeEventListener("resize", align);
      vv.removeEventListener("scroll", align);
      window.removeEventListener("scroll", align);
      observer.disconnect();
      root.style.removeProperty("--keyboard-inset");
    };
  }, [active, targetRef]);
}
