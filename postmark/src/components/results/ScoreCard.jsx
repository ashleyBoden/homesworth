import { useId, useState } from "react";
import { ChevronDown, ChevronUp, Minus, SlidersHorizontal } from "lucide-react";
import { DEFAULT_CRITERIA } from "../../constants/criteria";
import useCountUp from "../../hooks/useCountUp";
import WeightsDrawer from "./WeightsDrawer";
import styles from "./ScoreCard.module.css";

// Ring sizes: the desktop card, and the compact mobile card.
const RINGS = {
  full: { size: 200, radius: 84, stroke: 14 },
  compact: { size: 112, radius: 48, stroke: 10 },
};

// Words and arrow shapes, so the breakdown never relies on colour alone.
function rating({ score, weight }) {
  if (weight === 0) return { label: "Not counted", Icon: null, off: true };
  if (score == null) return { label: "No data", Icon: null };
  if (score >= 7) return { label: "Strong", Icon: ChevronUp };
  if (score >= 5) return { label: "Average", Icon: Minus };
  return { label: "Below average", Icon: ChevronDown };
}

// The best-scoring category that counts. With every weight Off, everything
// counts equally, so all of them are candidates.
function strongest(categories) {
  const scored = categories.filter((c) => c.score != null);
  const counted = scored.filter((c) => c.weight > 0);
  const pool = counted.length ? counted : scored;
  return pool.reduce((best, c) => (!best || c.score > best.score ? c : best), null);
}

function Ring({ overallScore, shownScore, compact }) {
  const gradientId = useId();
  const { size, radius, stroke } = compact ? RINGS.compact : RINGS.full;
  const centre = size / 2;
  const length = 2 * Math.PI * radius;
  // The ring follows the real score; CSS animates it there.
  const dash = ((overallScore ?? 0) / 10) * length;

  return (
    <div className={`${styles.ring} ${compact ? styles.ringCompact : ""}`}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FED7AA" />
            <stop offset="1" stopColor="#FFFFFF" />
          </linearGradient>
        </defs>
        <circle
          cx={centre}
          cy={centre}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth={stroke}
        />
        {overallScore != null && (
          <circle
            className={styles.arc}
            cx={centre}
            cy={centre}
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${length}`}
            transform={`rotate(-90 ${centre} ${centre})`}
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
  );
}

function Breakdown({ categories, id, hidden, className = "" }) {
  return (
    <ul
      id={id}
      hidden={hidden}
      className={`${styles.breakdown} ${className}`}
      aria-label="Score breakdown"
    >
      {categories.map((category) => {
        const { label, Icon, off } = rating(category);
        return (
          <li
            key={category.id}
            className={`${styles.row} ${off ? styles.rowOff : ""}`}
          >
            <span>{category.name}</span>
            <span className={styles.rating}>
              {Icon && <Icon size={14} strokeWidth={3} aria-hidden="true" />}
              {label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default function ScoreCard({
  overallScore,
  categories,
  weights,
  onWeightsChange,
  compact = false,
  className = "",
}) {
  const breakdownId = useId();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const shownScore = useCountUp(overallScore);
  const best = strongest(categories);

  const ring = (
    <Ring
      overallScore={overallScore}
      shownScore={shownScore}
      compact={compact}
    />
  );

  return (
    <section
      className={`${styles.card} ${compact ? styles.compact : ""} ${className}`}
      aria-labelledby="score-title"
    >
      {compact ? (
        <>
          <div className={styles.summary}>
            {ring}
            <div className={styles.summaryText}>
              <h2 id="score-title" className={styles.eyebrow}>
                Homesworth score
              </h2>
              <p className={styles.lead}>
                Based on your weightings.
                {best && (
                  <>
                    {" "}
                    Strongest on <strong>{best.name.toLowerCase()}</strong>.
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={styles.toggle}
            aria-expanded={breakdownOpen}
            aria-controls={breakdownId}
            onClick={() => setBreakdownOpen(!breakdownOpen)}
          >
            See breakdown
            <ChevronDown
              size={16}
              strokeWidth={2.4}
              aria-hidden="true"
              className={styles.chevron}
            />
          </button>
          <Breakdown
            id={breakdownId}
            categories={categories}
            className={styles.breakdownCompact}
            hidden={!breakdownOpen}
          />
        </>
      ) : (
        <>
          <h2 id="score-title" className={styles.eyebrow}>
            Homesworth score
          </h2>
          {ring}
          <Breakdown categories={categories} />
        </>
      )}

      {/* On mobile the bottom bar (ResultsBottomBar) adjusts the weights. */}
      {!compact && (
        <>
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
        </>
      )}
    </section>
  );
}
