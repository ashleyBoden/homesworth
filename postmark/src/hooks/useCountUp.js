import { useEffect, useRef, useState } from "react";
import usePrefersReducedMotion from "./usePrefersReducedMotion";

// Eases the shown value towards `target` (ease-out cubic). The first run
// starts from 0 after `delay` ms; later changes tween from wherever the value
// currently is. Returns `target` as-is under reduced motion, and null when
// there's no target.
export default function useCountUp(target, { duration = 600, delay = 200 } = {}) {
  const reducedMotion = usePrefersReducedMotion();
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);
  const startedRef = useRef(false);

  useEffect(() => {
    if (target == null || reducedMotion) return;

    let frame;
    const wait = startedRef.current ? 0 : delay;
    startedRef.current = true;

    const timer = setTimeout(() => {
      const from = shownRef.current;
      const start = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - start) / duration);
        const value = from + (target - from) * (1 - Math.pow(1 - k, 3));
        shownRef.current = value;
        setShown(value);
        if (k < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, wait);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, reducedMotion, duration, delay]);

  if (target == null) return null;
  return reducedMotion ? target : shown;
}
