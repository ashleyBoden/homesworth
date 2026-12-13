import { useLayoutEffect } from "react";

// While `active`, the page behind an overlay can't scroll. `overflow: hidden`
// alone doesn't stop touch scrolling on iOS, so pin the body in place and put
// the scroll position back afterwards.
export default function useScrollLock(active) {
  useLayoutEffect(() => {
    if (!active) return undefined;
    const { body } = document;
    const scrollY = window.scrollY;
    const saved = body.getAttribute("style");

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.overflow = "hidden";

    return () => {
      if (saved == null) body.removeAttribute("style");
      else body.setAttribute("style", saved);
      window.scrollTo({ top: scrollY, behavior: "instant" });
    };
  }, [active]);
}
