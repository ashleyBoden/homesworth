import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  DEFAULT_SCHOOL_FILTER,
  SCHOOL_FILTER_OPTIONS,
} from "../../constants/schoolFilters";
import styles from "./SchoolFilterMenu.module.css";

// The menu button in the Schools card header: Mainstream, Special schools or
// Both. A menu of radio items (ARIA menu button pattern): arrow keys, Home
// and End move, Enter or Space picks, Escape closes, and focus goes back to
// the button after picking or Escape.
export default function SchoolFilterMenu({ value, onChange }) {
  const [open, setOpen] = useState(false);
  // Which item to focus when the menu opens: the chosen one, or the last one
  // when opened with ArrowUp.
  const [focusOnOpen, setFocusOnOpen] = useState("checked");
  const buttonRef = useRef(null);
  const wrapRef = useRef(null);
  const itemRefs = useRef([]);
  const menuId = useId();

  const current =
    SCHOOL_FILTER_OPTIONS.find((o) => o.id === value) ??
    SCHOOL_FILTER_OPTIONS.find((o) => o.id === DEFAULT_SCHOOL_FILTER);
  const changed = current.id !== DEFAULT_SCHOOL_FILTER;
  const checkedIndex = SCHOOL_FILTER_OPTIONS.indexOf(current);

  useEffect(() => {
    if (!open) return;
    const index =
      focusOnOpen === "last" ? SCHOOL_FILTER_OPTIONS.length - 1 : checkedIndex;
    itemRefs.current[index]?.focus();
  }, [open, focusOnOpen, checkedIndex]);

  // A click or tap anywhere outside closes it, leaving focus where it lands.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const openMenu = (focus) => {
    setFocusOnOpen(focus);
    setOpen(true);
  };

  const closeMenu = ({ refocus }) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };

  const pick = (id) => {
    onChange(id);
    closeMenu({ refocus: true });
  };

  const onButtonKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openMenu(e.key === "ArrowUp" ? "last" : "checked");
    }
  };

  const onMenuKeyDown = (e) => {
    const count = SCHOOL_FILTER_OPTIONS.length;
    const focused = itemRefs.current.indexOf(document.activeElement);
    const moves = {
      ArrowDown: (focused + 1) % count,
      ArrowUp: (focused - 1 + count) % count,
      Home: 0,
      End: count - 1,
    };
    if (e.key in moves) {
      e.preventDefault();
      itemRefs.current[moves[e.key]]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeMenu({ refocus: true });
    } else if (e.key === "Tab") {
      // Focus moves on to the next thing on the page as usual.
      closeMenu({ refocus: false });
    }
  };

  return (
    <div ref={wrapRef} className={styles.wrap}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Showing: ${current.label}. Change schools to show`}
        onClick={() =>
          open ? closeMenu({ refocus: false }) : openMenu("checked")
        }
        onKeyDown={onButtonKeyDown}
      >
        <span className={`${styles.pill} ${changed ? styles.changed : ""}`}>
          {current.label}
          <ChevronDown
            size={14}
            strokeWidth={2.6}
            aria-hidden="true"
            className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}
          />
        </span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Schools to show"
          className={styles.menu}
          onKeyDown={onMenuKeyDown}
        >
          {SCHOOL_FILTER_OPTIONS.map((option, i) => (
            <button
              key={option.id}
              ref={(el) => (itemRefs.current[i] = el)}
              type="button"
              role="menuitemradio"
              aria-checked={option.id === current.id}
              tabIndex={-1}
              className={styles.item}
              onClick={() => pick(option.id)}
            >
              <span>
                <span className={styles.itemLabel}>{option.label}</span>
                <span className={styles.itemHint}>{option.hint}</span>
              </span>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={styles.tick}
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
