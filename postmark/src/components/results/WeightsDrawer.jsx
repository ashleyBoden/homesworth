import { useEffect, useId, useRef } from "react";
import { CATEGORIES, LEVELS } from "../../constants/criteria";
import WeightSlider from "../WeightSlider";
import styles from "./WeightsDrawer.module.css";

// Right-hand drawer with the same weight sliders as the Criteria page. Built
// on a modal <dialog>, which traps focus, makes the page behind it inert,
// closes on Escape and hands focus back to the button that opened it.
export default function WeightsDrawer({
  open,
  onClose,
  shownScore,
  score,
  weights,
  onWeightChange,
  onReset,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.drawer}
      aria-labelledby={titleId}
      onClose={onClose}
      // The panel fills the dialog, so a click that lands on the dialog
      // itself came from the backdrop.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.panel}>
        <div className={styles.header}>
          <div>
            <h2 id={titleId} className={styles.title}>
              Adjust weightings
            </h2>
            <p className={styles.subtitle}>Your score updates as you go.</p>
          </div>
          <div className={styles.score}>
            <p className={styles.scoreLabel}>Score</p>
            <p className={styles.scoreValue} aria-hidden="true">
              {shownScore != null ? shownScore.toFixed(1) : "–"}
            </p>
            <p className={styles.srOnly} aria-live="polite">
              {score != null ? `${score.toFixed(1)} out of 10` : "No score"}
            </p>
          </div>
        </div>

        <div className={styles.sliders}>
          {CATEGORIES.map(({ id, name }) => {
            const value = weights[id] ?? 0;
            return (
              <div key={id} className={styles.slider}>
                <div className={styles.sliderHeader}>
                  <label htmlFor={`adj-${id}`} className={styles.sliderName}>
                    {name}
                  </label>
                  <span className={styles.level} aria-hidden="true">
                    {LEVELS[value]}
                  </span>
                </div>
                <WeightSlider
                  id={`adj-${id}`}
                  value={value}
                  onChange={(v) => onWeightChange(id, v)}
                />
              </div>
            );
          })}
        </div>

        <div className={styles.footer}>
          <button type="button" className={styles.done} onClick={onClose}>
            Done
          </button>
          <button type="button" className={styles.reset} onClick={onReset}>
            Reset to defaults
          </button>
        </div>
      </div>
    </dialog>
  );
}
