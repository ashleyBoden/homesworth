import { useRef } from "react";
import { LEVELS } from "../constants/criteria";
import styles from "./LevelBar.module.css";

const LAST = LEVELS.length - 1;

// Tap-to-set weight level (Off → Top), replacing the old range slider.
// A radio group: only the chosen segment is in the tab order, and the arrow
// keys move between levels (wrapping), as in a native radio group. Label it
// with the id of the category name via `labelledBy`.
export default function LevelBar({ value, onChange, labelledBy, showLabels = false }) {
  const buttonsRef = useRef([]);

  const select = (level) => {
    onChange(level);
    buttonsRef.current[level]?.focus();
  };

  const onKeyDown = (e) => {
    let next;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = value === LAST ? 0 : value + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = value === 0 ? LAST : value - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = LAST;
    else return;
    e.preventDefault();
    select(next);
  };

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className={styles.group}
      data-level={value}
      onKeyDown={onKeyDown}
    >
      {LEVELS.map((label, i) => {
        const chosen = i === value;
        // Off fills only its own grey segment; any other level fills Low up to it.
        const filled = value === 0 ? i === 0 : i >= 1 && i <= value;
        return (
          <button
            key={label}
            ref={(el) => {
              buttonsRef.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={chosen}
            aria-label={label}
            tabIndex={chosen ? 0 : -1}
            className={styles.step}
            onClick={() => select(i)}
          >
            <span
              aria-hidden="true"
              className={styles.bar}
              data-step={i}
              data-filled={filled || undefined}
              data-chosen={chosen || undefined}
            />
            {showLabels && (
              <span aria-hidden="true" className={styles.label} data-chosen={chosen || undefined}>
                {label}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
