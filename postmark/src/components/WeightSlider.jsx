import { LEVELS } from "../constants/criteria";
import styles from "./WeightSlider.module.css";

// A 5-step weight slider (Off → Top). There's no visible level label: the
// level name is announced through aria-valuetext. Label it with a <label
// htmlFor={id}> or pass aria-label.
export default function WeightSlider({ id, value, onChange, ...rest }) {
  return (
    <input
      id={id}
      type="range"
      min="0"
      max={LEVELS.length - 1}
      step="1"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-valuetext={LEVELS[value]}
      data-level={value}
      className={styles.range}
      {...rest}
    />
  );
}
