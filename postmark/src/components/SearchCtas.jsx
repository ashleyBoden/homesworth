import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { SlidersHorizontal } from "lucide-react";
import SearchBar from "./SearchBar";
import useHistoryLayer from "../hooks/useHistoryLayer";
import styles from "./SearchCtas.module.css";

// The "Set your criteria" / "Search with defaults" pair. Choosing to search
// with defaults swaps the buttons for the animated search bar.
//
// Opening the search bar adds a history entry, so the browser / OS back
// gesture returns to the two buttons instead of leaving the page.
export default function SearchCtas({
  hint = "Using default weightings",
  note = "Defaults put commute and house prices first, then crime. You can change them any time.",
  onSearchWithDefaults,
}) {
  const [searchOpen, openSearch, closeSearch] = useHistoryLayer("searchOpen");
  const searching = searchOpen === true;

  const defaultsButton = useRef(null);
  const searchRef = useRef(null);
  const hasSearched = useRef(false);

  useEffect(() => {
    if (searching) {
      hasSearched.current = true;
    } else if (hasSearched.current) {
      // Coming back from the search bar: return focus to where it started.
      defaultsButton.current?.focus();
    }
  }, [searching]);

  if (searching) {
    return (
      // The hint under the bar stays above the keyboard too.
      <div ref={searchRef} className={styles.search}>
        <SearchBar autoFocus keepVisibleRef={searchRef} />
        <p className={styles.hint}>
          {hint}
          <span className={styles.sep} aria-hidden="true">
            {" · "}
          </span>
          <button
            type="button"
            className={styles.back}
            onClick={closeSearch}
          >
            set your own criteria instead
          </button>
        </p>
      </div>
    );
  }

  return (
    <>
      <div className={styles.ctas}>
        <Link to="/criteria" className={styles.primary}>
          <SlidersHorizontal size={18} strokeWidth={2.2} aria-hidden="true" />
          Set your criteria
        </Link>
        <button
          ref={defaultsButton}
          type="button"
          className={styles.secondary}
          onClick={() => {
            onSearchWithDefaults?.();
            openSearch(true);
          }}
        >
          Search with defaults
        </button>
      </div>
      {note && <p className={styles.note}>{note}</p>}
    </>
  );
}
