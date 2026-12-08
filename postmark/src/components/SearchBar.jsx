import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin } from "lucide-react";
import { getPostcodeSuggestions } from "../api/postcodeAPI";
import useKeepAboveKeyboard from "../hooks/useKeepAboveKeyboard";
import styles from "./SearchBar.module.css";

const MAX_SUGGESTIONS = 3;
const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;

const normalise = (s) => s.toUpperCase().replace(/\s/g, "");

// Split a suggestion into the part the user has typed (bold) and the rest,
// matching characters while ignoring spaces.
function splitMatch(postcode, query) {
  const q = normalise(query);
  if (!normalise(postcode).startsWith(q)) return { head: "", tail: postcode };
  let k = 0;
  let n = 0;
  while (k < postcode.length && n < q.length) {
    if (postcode[k] !== " ") n++;
    k++;
  }
  return { head: postcode.slice(0, k), tail: postcode.slice(k) };
}

// Props:
//  - defaultQuery / onQueryChange: start from, and report, the typed text, so
//    a parent can keep it when the bar closes.
//  - suggestionsAbove: open the suggestions upwards (bar pinned above the
//    on-screen keyboard).
//  - keepAboveKeyboard: scroll the page to keep the bar above the keyboard.
//    Turn off when the parent positions the bar itself.
//  - keepVisibleRef: what to keep above the keyboard, if more than the bar
//    (e.g. a line of text under it). Defaults to the bar and its suggestions.
export default function SearchBar({
  onSubmit,
  autoFocus = false,
  defaultQuery = "",
  onQueryChange,
  suggestionsAbove = false,
  keepAboveKeyboard = true,
  keepVisibleRef,
}) {
  const navigate = useNavigate();
  const baseId = useId();
  const inputId = `${baseId}-postcode`;
  const listId = `${baseId}-list`;
  const optionId = (i) => `${baseId}-option-${i}`;

  const [query, setQuery] = useState(defaultQuery);
  // The suggestions, and the query they were fetched for.
  const [results, setResults] = useState({ query: "", list: [] });
  const [active, setActive] = useState(-1);
  const [closed, setClosed] = useState(false);
  const [focused, setFocused] = useState(false);
  const formRef = useRef(null);
  const barRef = useRef(null);
  const inputRef = useRef(null);

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < MIN_QUERY_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await getPostcodeSuggestions(trimmed, {
          signal: controller.signal,
        });
        setResults({ query: trimmed, list: result.slice(0, MAX_SUGGESTIONS) });
      } catch (err) {
        if (err.name !== "AbortError") setResults({ query: trimmed, list: [] });
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  // A complete postcode hides the list. It stays hidden until results for
  // the new query arrive (e.g. after deleting a character), rather than
  // briefly reopening with the one old match and then growing again.
  const suggestions = results.list;
  const exactMatch =
    suggestions.length === 1 &&
    normalise(suggestions[0]) === normalise(results.query);
  const visible =
    !closed && trimmed.length >= MIN_QUERY_LENGTH && !exactMatch
      ? suggestions
      : [];
  const open = visible.length > 0;
  const activeIndex = open && active < visible.length ? active : -1;

  // Keep the bar and its suggestions just above the on-screen keyboard.
  useKeepAboveKeyboard(keepVisibleRef ?? barRef, {
    active: focused && keepAboveKeyboard,
  });

  // Tapping anywhere outside the search dismisses the keyboard (iOS doesn't
  // always do this itself). The search bar stays open.
  useEffect(() => {
    if (!focused) return undefined;
    const onPointerDown = (e) => {
      if (!formRef.current?.contains(e.target)) inputRef.current?.blur();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [focused]);

  const pick = (postcode) => {
    setQuery(postcode);
    onQueryChange?.(postcode);
    setClosed(true);
    setActive(-1);
  };

  const handleChange = (e) => {
    const input = e.target;
    const upper = input.value.toUpperCase();
    if (upper !== input.value) {
      // Update the DOM value ourselves so the caret stays put when editing
      // mid-string (React would otherwise move it to the end).
      const { selectionStart, selectionEnd } = input;
      input.value = upper;
      input.setSelectionRange(selectionStart, selectionEnd);
    }
    setQuery(upper);
    onQueryChange?.(upper);
    setClosed(false);
    setActive(-1);
  };

  const handleKeyDown = (e) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((activeIndex + 1) % visible.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((activeIndex - 1 + visible.length) % visible.length);
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      pick(visible[activeIndex]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setClosed(true);
      setActive(-1);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!trimmed) return;
    if (onSubmit) onSubmit(trimmed);
    else navigate("/results", { state: { postcode: trimmed } });
  };

  // Suggestions sit inside the same card: below the input, or above it when
  // the bar is pinned above the keyboard.
  const suggestionsList = open && (
    <div
      className={`${styles.drop} ${suggestionsAbove ? styles.dropAbove : ""}`}
    >
      <ul
        id={listId}
        role="listbox"
        aria-label="Postcode suggestions"
        className={styles.list}
      >
        {visible.map((postcode, i) => {
          const { head, tail } = splitMatch(postcode, query);
          return (
            <li
              key={postcode}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              className={`${styles.option} ${i === activeIndex ? styles.optionActive : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(postcode)}
            >
              <MapPin
                size={16}
                strokeWidth={2}
                className={styles.pin}
                aria-hidden="true"
              />
              <span>
                <strong className={styles.head}>{head}</strong>
                {tail}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles.keys} aria-hidden="true">
        ↑ ↓ to move · Enter to choose
      </p>
    </div>
  );

  return (
    <form ref={formRef} className={styles.form} onSubmit={handleSubmit}>
      <label htmlFor={inputId} className={styles.srOnly}>
        Postcode
      </label>
      <div ref={barRef} className={styles.bar}>
        {suggestionsAbove && suggestionsList}
        <div className={styles.row}>
          <input
            ref={inputRef}
            id={inputId}
            className={styles.input}
            value={query}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              setClosed(true);
            }}
            autoFocus={autoFocus}
            autoComplete="off"
            enterKeyHint="search"
            spellCheck={false}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              activeIndex >= 0 ? optionId(activeIndex) : undefined
            }
            placeholder="Enter a postcode"
          />
          <button type="submit" className={styles.go}>
            Score it
          </button>
        </div>
        {!suggestionsAbove && suggestionsList}
      </div>
    </form>
  );
}
