import { useLayoutEffect } from "react";

// While `active`, keeps `--vv-bottom` on the target element set to the bottom
// of the visible area (above the on-screen keyboard), in the same coordinates
// as `position: fixed`. Uses visualViewport for the real visible height rather
// than guessing a keyboard height.
export default function useVisualViewportBottom(targetRef, active) {
  useLayoutEffect(() => {
    const el = targetRef.current;
    const vv = window.visualViewport;
    if (!active || !el) return undefined;

    const update = () => {
      const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      el.style.setProperty("--vv-bottom", `${Math.round(bottom)}px`);
    };
    update();
    if (!vv) return undefined;
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [targetRef, active]);
}
