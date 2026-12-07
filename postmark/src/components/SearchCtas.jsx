import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { SlidersHorizontal } from "lucide-react";
import SearchBar from "./SearchBar";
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
  const location = useLocation();
  const navigate = useNavigate();
  const searchEntry = location.state?.searchOpen === true;

  // Local state, set straight away in the tap handler: router navigations run
  // in a transition, and iOS only opens the keyboard for a focus that happens
  // during the tap itself.
  const [searching, setSearching] = useState(searchEntry);

  // Moving off the search entry (back gesture) closes the search bar; moving
  // forward onto it opens it again. Read the entry straight from popstate:
  // the router applies it in a transition, so a quick Back can land before
  // React has rendered the search entry at all.
  useEffect(() => {
    // react-router keeps location.state under `usr` in the history entry.
    const onPopState = (e) => setSearching(e.state?.usr?.searchOpen === true);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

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
          {hint}
          <span className={styles.sep} aria-hidden="true">
            {" · "}
          </span>
          <button
            type="button"
            className={styles.back}
            onClick={() => {
              setSearching(false);
              if (searchEntry) navigate(-1);
            }}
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
            navigate(location.pathname, {
              state: { ...location.state, searchOpen: true },
            });
          }}
        >
          Search with defaults
        </button>
      </div>
      {note && <p className={styles.note}>{note}</p>}
    </>
  );
}
