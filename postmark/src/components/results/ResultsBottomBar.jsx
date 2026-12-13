import { useId } from "react";
import { createPortal } from "react-dom";
import { ChevronUp } from "lucide-react";
import LevelBar from "../LevelBar";
import { CATEGORIES, DEFAULT_CRITERIA, LEVELS } from "../../constants/criteria";
import useCountUp from "../../hooks/useCountUp";
import useHistoryLayer from "../../hooks/useHistoryLayer";
import useOverlay from "../../hooks/useOverlay";
import bar from "../BottomBar.module.css";
import styles from "./ResultsBottomBar.module.css";

// Mobile Results (docs/design/mobile/results.html): a sticky bar with
// "Adjust weightings" and a pill showing the live score. The button toggles
// a panel of level bars that slides up from just above the bar; the score
// (ring, number and pill) animates as levels change. While the panel is open
// the page behind can't scroll or be focused, and the browser / OS back
// gesture closes it instead of leaving the page.
export default function ResultsBottomBar({ overallScore, weights, onWeightsChange }) {
  const [layer, openLayer, closeLayer] = useHistoryLayer("resultsLayer");
  const open = layer != null;
  const panelId = useId();
  const headingId = useId();
  const baseId = useId();
  // Mounted with the score card, so this tween runs in step with its ring.
  const shownScore = useCountUp(overallScore);

  useOverlay(open, closeLayer);

  return createPortal(
    <>
      {open && <div className={bar.dim} aria-hidden="true" onClick={closeLayer} />}

      {/* The panel comes after the bar in the DOM, so Tab goes from the
          button into the level bars; column-reverse puts it above. */}
      <div className={`${bar.dock} ${styles.dock}`}>
        <div className={bar.bar}>
          <button
            type="button"
            className={bar.toggle}
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={() => (open ? closeLayer() : openLayer("adjust"))}
          >
            Adjust weightings
            <ChevronUp
              size={16}
              strokeWidth={2.6}
              aria-hidden="true"
              className={`${bar.chevron} ${open ? bar.chevronOpen : ""}`}
            />
          </button>
          <div className={styles.pill} aria-hidden="true" data-testid="score-pill">
            {shownScore != null ? shownScore.toFixed(1) : "–"}
          </div>
        </div>

        {open && (
          <div
            id={panelId}
            role="dialog"
            aria-labelledby={headingId}
            className={`${bar.panel} ${styles.panel}`}
          >
            <h2 id={headingId} className={styles.title}>
              Adjust weightings
            </h2>
            <p className={styles.subtitle}>Your score updates as you go.</p>
            <p className={styles.srOnly} aria-live="polite">
              {overallScore != null
                ? `Score ${overallScore.toFixed(1)} out of 10`
                : "No score"}
            </p>

            <div className={styles.categories}>
              {CATEGORIES.map(({ id, name, Icon }) => {
                const value = weights[id] ?? 0;
                const nameId = `${baseId}-${id}`;
                return (
                  <div key={id} className={styles.category}>
                    <div className={styles.categoryHeader}>
                      <span className={styles.iconTile} aria-hidden="true">
                        <Icon size={16} strokeWidth={2} />
                      </span>
                      <span id={nameId} className={styles.name}>
                        {name}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`${styles.level} ${value === 0 ? styles.levelOff : ""}`}
                      >
                        {LEVELS[value]}
                      </span>
                    </div>
                    <LevelBar
                      labelledBy={nameId}
                      value={value}
                      onChange={(v) => onWeightsChange({ ...weights, [id]: v })}
                    />
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className={styles.reset}
              onClick={() => onWeightsChange(DEFAULT_CRITERIA.weights)}
            >
              Reset to defaults
            </button>
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}
