import { useId, useState } from "react";
import { ChevronDown, ChevronUp, Minus, SlidersHorizontal } from "lucide-react";
import { DEFAULT_CRITERIA } from "../../constants/criteria";
import useCountUp from "../../hooks/useCountUp";
import WeightsDrawer from "./WeightsDrawer";
import styles from "./ScoreCard.module.css";

const RING_RADIUS = 84;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

// Words and arrow shapes, so the breakdown never relies on colour alone.
function rating({ score, weight }) {
  if (weight === 0) return { label: "Not counted", Icon: null, off: true };
  if (score == null) return { label: "No data", Icon: null };
  if (score >= 7) return { label: "Strong", Icon: ChevronUp };
  if (score >= 5) return { label: "Average", Icon: Minus };
  return { label: "Below average", Icon: ChevronDown };
}

export default function ScoreCard({
  overallScore,
  categories,
  weights,
  onWeightsChange,
  className = "",
}) {
  const gradientId = useId();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const shownScore = useCountUp(overallScore);
  // The ring follows the real score; CSS animates it there.
  const dash = ((overallScore ?? 0) / 10) * RING_LENGTH;

  return (
    <section
      className={`${styles.card} ${className}`}
      aria-labelledby="score-title"
    >
      <h2 id="score-title" className={styles.eyebrow}>
        Homesworth score
      </h2>

      <div className={styles.ring}>
        <svg viewBox="0 0 200 200" width="200" height="200" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FED7AA" />
              <stop offset="1" stopColor="#FFFFFF" />
            </linearGradient>
          </defs>
          <circle
            cx="100"
            cy="100"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="14"
          />
          {overallScore != null && (
            <circle
              className={styles.arc}
              cx="100"
              cy="100"
              r={RING_RADIUS}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${RING_LENGTH}`}
              transform="rotate(-90 100 100)"
            />
          )}
        </svg>
        {/* The counting number is hidden from screen readers, which get the
            final score once instead. */}
        <p className={styles.number} aria-hidden="true">
          <span className={styles.value}>
            {shownScore != null ? shownScore.toFixed(1) : "–"}
          </span>
          <span className={styles.outOf}>out of 10</span>
        </p>
        <p className={styles.srOnly}>
          {overallScore != null
            ? `${overallScore.toFixed(1)} out of 10`
            : "No score"}
        </p>
      </div>

      <ul className={styles.breakdown} aria-label="Score breakdown">
        {categories.map((category) => {
          const { label, Icon, off } = rating(category);
          return (
            <li
              key={category.id}
              className={`${styles.row} ${off ? styles.rowOff : ""}`}
            >
              <span>{category.name}</span>
              <span className={styles.rating}>
                {Icon && (
                  <Icon size={14} strokeWidth={3} aria-hidden="true" />
                )}
                {label}
              </span>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        className={styles.adjust}
        aria-haspopup="dialog"
        onClick={() => setDrawerOpen(true)}
      >
        <SlidersHorizontal size={16} strokeWidth={2.2} aria-hidden="true" />
        Adjust weightings
      </button>

      <WeightsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        shownScore={shownScore}
        score={overallScore}
        weights={weights}
        onWeightChange={(id, value) =>
          onWeightsChange({ ...weights, [id]: value })
        }
        onReset={() => onWeightsChange(DEFAULT_CRITERIA.weights)}
      />
    </section>
  );
}
