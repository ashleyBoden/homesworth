import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// An overlay (search bar, bottom panel…) that the browser / OS back gesture
// closes instead of leaving the page. Opening it adds a history entry with
// `state[key] = value`; Back steps off that entry and closes it.
//
// Returns [layer, openLayer(value), closeLayer()]. `layer` is the open value,
// or null. State is set straight away in the tap handler: router navigations
// run in a transition, and iOS only opens the keyboard for a focus that
// happens during the tap itself.
export default function useHistoryLayer(key) {
  const location = useLocation();
  const navigate = useNavigate();
  const [layer, setLayer] = useState(() => location.state?.[key] ?? null);

  // Moving off the entry (back gesture) closes the layer; moving forward onto
  // it opens it again. Read the entry straight from popstate: the router
  // applies it in a transition, so a quick Back can land before React has
  // rendered the entry at all. react-router keeps state under `usr`.
  useEffect(() => {
    const onPopState = (e) => setLayer(e.state?.usr?.[key] ?? null);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [key]);

  const onLayerEntry = () => window.history.state?.usr?.[key] != null;

  const openLayer = (value = true) => {
    setLayer(value);
    // Swapping one layer for another replaces the entry rather than stacking.
    navigate(location.pathname, {
      replace: onLayerEntry(),
      state: { ...location.state, [key]: value },
    });
  };

  const closeLayer = () => {
    setLayer(null);
    if (onLayerEntry()) navigate(-1);
  };

  return [layer, openLayer, closeLayer];
}
