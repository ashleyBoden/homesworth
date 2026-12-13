import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronUp } from "lucide-react";
import SearchBar from "./SearchBar";
import WeightSummary from "./WeightSummary";
import useHistoryLayer from "../hooks/useHistoryLayer";
import useOverlay from "../hooks/useOverlay";
import { SEARCH_TOP } from "../hooks/useSearchScroll";
import bar from "./BottomBar.module.css";
import styles from "./CriteriaBottomBar.module.css";

// Mobile Criteria: a sticky bar with "Summary" and "Search".
//  - Summary toggles a panel that slides up from just above the bar.
//  - Search opens the search bar near the top of the screen, clear of the
//    keyboard, with suggestions below it. Tapping anywhere outside closes it
//    but keeps the typed text (the Search button then shows it).
// While either is open the page behind can't scroll or be focused, and the
// browser / OS back gesture closes it instead of leaving the page.
export default function CriteriaBottomBar({ weights }) {
  const [layer, openLayer, closeLayer] = useHistoryLayer("criteriaLayer");
  const [query, setQuery] = useState("");
  const summaryOpen = layer === "summary";
  const searching = layer === "search";

  const panelId = useId();
  const headingId = useId();
  const summaryButton = useRef(null);
  const searchButton = useRef(null);

  // Where the search sits: SEARCH_TOP below the top of the visible screen,
  // worked out once on focus (offsetTop covers iOS panning the visible area).
  const [searchTop, setSearchTop] = useState(SEARCH_TOP);

  // The page behind can't scroll or be reached, and Escape closes. The bar
  // and its layers are portalled outside #root, so they stay live.
  useOverlay(layer != null, closeLayer);

  // Coming back from search: return focus to the button that opened it.
  const prevLayer = useRef(layer);
  useEffect(() => {
    if (prevLayer.current === "search" && !layer) searchButton.current?.focus();
    prevLayer.current = layer;
  }, [layer]);

  const trimmed = query.trim();

  return createPortal(
    <>
      {summaryOpen && (
        <div className={bar.dim} aria-hidden="true" onClick={closeLayer} />
      )}

      {!searching && (
        <div className={bar.dock}>
          {summaryOpen && (
            <div
              id={panelId}
              role="dialog"
              aria-labelledby={headingId}
              className={bar.panel}
            >
              <WeightSummary weights={weights} headingId={headingId} />
            </div>
          )}
          <div className={bar.bar}>
            <button
              ref={summaryButton}
              type="button"
              className={bar.toggle}
              aria-expanded={summaryOpen}
              aria-controls={summaryOpen ? panelId : undefined}
              onClick={() => (summaryOpen ? closeLayer() : openLayer("summary"))}
            >
              Summary
              <ChevronUp
                size={16}
                strokeWidth={2.6}
                aria-hidden="true"
                className={`${bar.chevron} ${summaryOpen ? bar.chevronOpen : ""}`}
              />
            </button>
            <button
              ref={searchButton}
              type="button"
              className={styles.search}
              onClick={() => openLayer("search")}
            >
              {trimmed ? `Search ${trimmed}` : "Search"}
            </button>
          </div>
        </div>
      )}

      {searching && (
        <>
          <div
            className={`${bar.dim} ${styles.dimLight}`}
            aria-hidden="true"
            onClick={closeLayer}
          />
          <div className={styles.searchLayer} style={{ top: searchTop }}>
            <SearchBar
              autoFocus
              defaultQuery={query}
              onQueryChange={setQuery}
              onFocus={() =>
                setSearchTop(
                  Math.round((window.visualViewport?.offsetTop ?? 0) + SEARCH_TOP),
                )
              }
            />
          </div>
        </>
      )}
    </>,
    document.body,
  );
}
