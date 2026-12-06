import { CATEGORIES, GROUP_TITLES } from "../constants/criteria";
import styles from "./WeightSummary.module.css";

// "Your score will focus on": categories grouped by weight level, highest
// first, as chips with each category's share of the total weight. Only
// non-empty groups show.
export default function WeightSummary({ weights }) {
  const total = CATEGORIES.reduce((n, c) => n + (weights[c.id] ?? 0), 0);
  const allOff = total === 0;

  const groups = [];
  for (let level = GROUP_TITLES.length - 1; level >= 0; level--) {
    const items = CATEGORIES.filter((c) => (weights[c.id] ?? 0) === level);
    if (items.length) groups.push({ level, items });
  }

  return (
    <div>
      <h2 className={styles.heading}>Your score will focus on</h2>
      <div className={styles.groups}>
        {groups.map(({ level, items }) => (
          <div key={level}>
            <h3 className={styles.groupTitle}>{GROUP_TITLES[level]}</h3>
            <ul className={styles.chips}>
              {items.map(({ id, name, Icon }) => (
                // Keyed by level too, so a chip that changes group re-mounts
                // and pops in.
                <li
                  key={`${level}-${id}`}
                  className={`${styles.chip} ${level === 0 ? styles.chipOff : ""}`}
                >
                  <Icon size={16} strokeWidth={2} aria-hidden="true" />
                  <span className={styles.chipName}>{name}</span>
                  {level > 0 && (
                    <span className={styles.pct}>
                      {Math.round((level / total) * 100)}%
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {allOff && (
        <p className={styles.note}>
          Nothing is turned on, so every category will count equally.
        </p>
      )}
    </div>
  );
}
