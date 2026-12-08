import { useCallback, useSyncExternalStore } from "react";

// The mobile layout applies at and below this width (docs/design/mobile/MOBILE.md).
export const MOBILE_QUERY = "(max-width: 900px)";

// True while the media query matches; re-renders when that changes.
export default function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  const getSnapshot = () => window.matchMedia(query).matches;
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
