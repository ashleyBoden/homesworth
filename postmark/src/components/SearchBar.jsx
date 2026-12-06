import { useEffect, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin } from "lucide-react";
import { getPostcodeSuggestions } from "../api/postcodeAPI";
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

export default function SearchBar({ onSubmit, autoFocus = false }) {
  const navigate = useNavigate();
  const baseId = useId();
  const inputId = `${baseId}-postcode`;
  const listId = `${baseId}-list`;
  const optionId = (i) => `${baseId}-option-${i}`;

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [active, setActive] = useState(-1);
  const [closed, setClosed] = useState(false);

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < MIN_QUERY_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await getPostcodeSuggestions(trimmed, {
          signal: controller.signal,
        });
        setSuggestions(result.slice(0, MAX_SUGGESTIONS));
      } catch (err) {
        if (err.name !== "AbortError") setSuggestions([]);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const exactMatch =
    suggestions.length === 1 && normalise(suggestions[0]) === normalise(query);
  const visible =
    !closed && trimmed.length >= MIN_QUERY_LENGTH && !exactMatch
      ? suggestions
      : [];
  const open = visible.length > 0;
  const activeIndex = open && active < visible.length ? active : -1;

  const pick = (postcode) => {
    setQuery(postcode);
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

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label htmlFor={inputId} className={styles.srOnly}>
        Postcode
      </label>
      <div className={styles.bar}>
        <div className={styles.row}>
          <input
            id={inputId}
            className={styles.input}
            value={query}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={() => setClosed(true)}
            autoFocus={autoFocus}
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              activeIndex >= 0 ? optionId(activeIndex) : undefined
            }
            placeholder="Enter a postcode, e.g. NG6 8JU"
          />
          <button type="submit" className={styles.go}>
            Score it
          </button>
        </div>
        {open && (
          <div className={styles.drop}>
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
        )}
      </div>
    </form>
  );
}
