import { Check, House, Info, Minus } from "lucide-react";
import WatercolourBlobs from "./WatercolourBlobs";
import styles from "./LoadingScreen.module.css";

// What a screen reader hears after each step's label.
const STATUS_TEXT = {
  done: "done",
  failed: "couldn't load",
  running: "in progress",
  waiting: "waiting",
};

function StepMarker({ status }) {
  if (status === "done") {
    return (
      <span className={`${styles.marker} ${styles.done}`}>
        <Check size={14} strokeWidth={3} />
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className={`${styles.marker} ${styles.failed}`}>
        <Minus size={14} strokeWidth={3} />
      </span>
    );
  }
  return <span className={`${styles.marker} ${styles[status]}`} />;
}

// The Results loading screen. Only shows progress: Results does the fetching
// and passes in `steps` (see buildLoadingSteps in constants/loadingSteps.js).
export default function LoadingScreen({ postcode, steps }) {
  const finished = steps.filter(
    ({ status }) => status === "done" || status === "failed",
  ).length;
  const runningIndex = steps.findIndex(({ status }) => status === "running");
  const running = steps[runningIndex];
  const stepNumber = running ? runningIndex + 1 : steps.length;

  return (
    <div className={styles.screen}>
      <WatercolourBlobs />

      <div className={styles.column}>
        <div className={styles.ring} aria-hidden="true">
          <span className={styles.ringInner}>
            <House className={styles.house} strokeWidth={2} />
          </span>
        </div>

        <h1 className={styles.heading}>Scoring {postcode}</h1>
        <p className={styles.subheading}>Sit back, this takes a few seconds.</p>

        <div
          className={styles.card}
          role="status"
          aria-live="polite"
          aria-label="Loading progress"
        >
          <ol className={styles.steps}>
            {steps.map(({ id, label, status }) => (
              // aria-atomic: announce "label, done" rather than just "done".
              <li
                key={id}
                className={`${styles.step} ${styles[`${status}Step`]}`}
                aria-atomic="true"
              >
                <span className={styles.markerSlot} aria-hidden="true">
                  <StepMarker status={status} />
                </span>
                <span className={styles.label}>{label}</span>
                <span className={styles.srOnly}>, {STATUS_TEXT[status]}</span>
              </li>
            ))}
          </ol>

          <div className={styles.footer}>
            <div className={styles.footerText}>
              <span>
                Step {stepNumber} of {steps.length}
              </span>
              <span>Usually under 10 seconds</span>
            </div>
            <div className={styles.track} aria-hidden="true">
              <div
                className={styles.fill}
                style={{ "--progress": finished / steps.length }}
              />
            </div>
          </div>
        </div>

        {running && (
          <p className={styles.tip}>
            <Info className={styles.tipIcon} size={15} aria-hidden="true" />
            {running.tip}
          </p>
        )}
      </div>
    </div>
  );
}
