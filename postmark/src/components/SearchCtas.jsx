import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SlidersHorizontal } from "lucide-react";
import SearchBar from "./SearchBar";
import styles from "./SearchCtas.module.css";

// The "Set your criteria" / "Search with defaults" pair. Choosing to search
// with defaults swaps the buttons for the animated search bar.
export default function SearchCtas({
  hint = "Using default weightings",
  note = "Defaults put commute and house prices first, then crime. You can change them any time.",
  onSearchWithDefaults,
}) {
  const [searching, setSearching] = useState(false);
  const defaultsButton = useRef(null);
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
      <div className={styles.search}>
        <SearchBar autoFocus />
        <p className={styles.hint}>
          {hint} ·{" "}
          <button
            type="button"
            className={styles.back}
            onClick={() => setSearching(false)}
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
            setSearching(true);
          }}
        >
          Search with defaults
        </button>
      </div>
      {note && <p className={styles.note}>{note}</p>}
    </>
  );
}
