import { useEffect } from "react";
import useScrollLock from "./useScrollLock";

// While `open`, an overlay portalled outside #root (bottom panel, search
// layer…) behaves as modal: the page behind can't scroll, can't be reached
// with the keyboard or a screen reader, and Escape calls `onClose` (unless
// something inside, e.g. a suggestions list, already used it).
export default function useOverlay(open, onClose) {
  useScrollLock(open);

  useEffect(() => {
    const root = document.getElementById("root");
    if (!open || !root) return undefined;
    root.inert = true;
    return () => {
      root.inert = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });
}
