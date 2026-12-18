import { useState } from "react";
import useMediaQuery, { MOBILE_QUERY } from "../../hooks/useMediaQuery";
import styles from "./WatercolourBlobs.module.css";

// Pastel pairs: the main colour, then the lighter one layered under it.
const COLOURS = [
  ["#F9A8D4", "#FBCFE8"], // pink
  ["#D8B4FE", "#E9D5FF"], // lilac
  ["#FDBA74", "#FED7AA"], // peach
  ["#FDA4AF", "#FFE4E6"], // rose
  ["#C4B5FD", "#DDD6FE"], // violet
  ["#F0ABFC", "#FAE8FF"], // orchid
  ["#FCA5A5", "#FEE2E2"], // coral
  ["#A5B4FC", "#E0E7FF"], // periwinkle
];

const between = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const direction = () => pick(["alternate", "alternate-reverse"]);

// `count` blobs between `minSize` and `maxSize` px, each with its own
// durations, a negative delay (so it starts part-way along its path) and a
// direction per axis (so they don't all head the same way). Kept outside the
// component: it's random, so it runs once on mount, not on every render.
function makeBlobs(count, minSize, maxSize) {
  return Array.from({ length: count }, (_, i) => {
    const xDuration = between(26, 46);
    const yDuration = between(30, 50);
    const morphDuration = between(9, 16);
    const [c1, c2] = pick(COLOURS);
    return {
      id: i,
      style: {
        "--size": `${Math.round(between(minSize, maxSize))}px`,
        "--c1": c1,
        "--c2": c2,
        "--x-duration": `${xDuration.toFixed(1)}s`,
        "--y-duration": `${yDuration.toFixed(1)}s`,
        "--morph-duration": `${morphDuration.toFixed(1)}s`,
        "--x-delay": `${(-between(0, 2 * xDuration)).toFixed(1)}s`,
        "--y-delay": `${(-between(0, 2 * yDuration)).toFixed(1)}s`,
        "--morph-delay": `${(-between(0, 2 * morphDuration)).toFixed(1)}s`,
        "--x-direction": direction(),
        "--y-direction": direction(),
        // Where it sits when motion is reduced (0–1 across the container).
        "--x-start": Math.random().toFixed(3),
        "--y-start": Math.random().toFixed(3),
      },
    };
  });
}

// Drifting watercolour blobs behind the loading screen. Decorative only.
export default function WatercolourBlobs() {
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const [blobs] = useState(() => ({
    desktop: makeBlobs(14, 120, 340),
    mobile: makeBlobs(16, 60, 170),
  }));

  return (
    <div className={styles.layer} aria-hidden="true">
      {(isMobile ? blobs.mobile : blobs.desktop).map(({ id, style }) => (
        <span key={id} className={styles.driftX} style={style}>
          <span className={styles.driftY}>
            <span className={styles.blob} />
          </span>
        </span>
      ))}
    </div>
  );
}
