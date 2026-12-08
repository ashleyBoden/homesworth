import { useCallback, useLayoutEffect, useRef } from "react";

// How far below the top of the visible screen the search bar sits once the
// input is focused. Near the top, the bar and its suggestions stay clear of
// the keyboard and of whatever the browser puts on top of it (Safari's
// address bar, the autofill strip), whose heights we can't reliably measure.
export const SEARCH_TOP = 96;

// Distance to scroll so `el`'s top sits SEARCH_TOP below the top of the
// visible screen. visualViewport.offsetTop accounts for iOS panning the
// visible area while the keyboard is open.
export function searchTopDelta(el) {
  const offsetTop = window.visualViewport?.offsetTop ?? 0;
  return Math.round(el.getBoundingClientRect().top - offsetTop - SEARCH_TOP);
}

// While `active`: the page gets bottom padding equal to the viewport height
// (so the bar can always be scrolled up that far), and the returned function,
// called on focus, scrolls once to put `targetRef`'s top SEARCH_TOP below the
// top of the visible screen. Nothing else moves the page: not the keyboard,
// not suggestions appearing or going (they have room below the bar).
export default function useSearchScroll(targetRef, active) {
  const frame = useRef(0);

  useLayoutEffect(() => {
    if (!active) return undefined;
    const root = document.documentElement;
    root.setAttribute("data-search-room", "");
    return () => root.removeAttribute("data-search-room");
  }, [active]);

  return useCallback(() => {
    if (!active) return;
    cancelAnimationFrame(frame.current);
    // A frame later: an autoFocus fires before refs and the padding are set.
    frame.current = requestAnimationFrame(() => {
      const el = targetRef.current;
      if (!el) return; // unmounted in the meantime
      const delta = searchTopDelta(el);
      if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: "instant" });
    });
  }, [active, targetRef]);
}
