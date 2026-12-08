import { useEffect } from "react";

// Gap between the bottom of the target and the top of the keyboard.
const GAP_BELOW = 12;
// Leave the target alone while its bottom is this close above the keyboard.
const TOLERANCE = 16;
// Never scroll the top of the target closer than this to the top of the screen.
const GAP_ABOVE = 8;
// How long events after our own scroll are treated as caused by it.
const SETTLE_MS = 100;

// While `active` (e.g. an input inside `targetRef` is focused) and an
// on-screen keyboard is open, scroll the page only as far as needed so the
// target sits just above the keyboard. Uses the visualViewport API for the
// real visible height rather than guessing a keyboard height.
//
// Built so it can't loop or fight the browser:
//  - It reacts only to the keyboard opening, closing or changing height
//    (visualViewport "resize") and to the target changing height
//    (ResizeObserver). Never to scroll events: the browser's own scrolling
//    (e.g. iOS revealing the caret) and ours are left alone.
//  - It does nothing while the target's bottom is 0–16px above the keyboard.
//  - Work is batched into one animation frame and scrolls instantly.
//  - Resize events just after our own scroll are taken as caused by it
//    (e.g. the browser toolbar moving) and dropped. A height change of the
//    target in that window is kept and checked once afterwards.
export default function useKeepAboveKeyboard(targetRef, { active }) {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const el = targetRef.current;
    if (!active || !vv || !el) return undefined;

    let frame = 0;
    let adjusting = false;
    let settleTimer = 0;
    let recheck = false;

    const adjust = () => {
      frame = 0;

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
      // Both are in layout-viewport coordinates.
      const rect = el.getBoundingClientRect();
      const visibleTop = vv.offsetTop;
      const visibleBottom = vv.offsetTop + vv.height;
      const gap = visibleBottom - rect.bottom;
      const inPlace = gap >= 0 && gap <= TOLERANCE;
      if (inPlace && rect.top >= visibleTop) return;

      // Where the top of the visible area should be: the target's bottom just
      // above the keyboard, but never past the target's own top, and never
      // above the top of the page.
      const top = rect.top + window.scrollY;
      const bottom = rect.bottom + window.scrollY;
      const wanted = Math.max(
        0,
        Math.min(bottom + GAP_BELOW - vv.height, top - GAP_ABOVE),
      );
      const delta = Math.round(wanted - vv.pageTop);
      if (Math.abs(delta) < 1) return;

      adjusting = true;
      window.scrollBy({ top: delta, behavior: "instant" });
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        adjusting = false;
        if (recheck) {
          recheck = false;
          schedule();
        }
      }, SETTLE_MS);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(adjust);
    };

    // The keyboard opened, closed or changed height. Right after our own
    // scroll, a resize is the browser reacting to it: ignore.
    const onResize = () => {
      if (!adjusting) schedule();
    };

    // The target got taller or shorter (suggestions came or went). Width-only
    // changes (e.g. the bar's opening animation) don't matter.
    let height = el.getBoundingClientRect().height;
    const observer = new ResizeObserver(() => {
      const next = el.getBoundingClientRect().height;
      if (Math.abs(next - height) < 0.5) return;
      height = next;
      if (adjusting) recheck = true;
      else schedule();
    });

    vv.addEventListener("resize", onResize);
    observer.observe(el);
    // Line up straight away if the keyboard is already open.
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settleTimer);
      vv.removeEventListener("resize", onResize);
      observer.disconnect();
      root.style.removeProperty("--keyboard-inset");
    };
  }, [active, targetRef]);
}
