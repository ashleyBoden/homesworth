import { CATEGORIES, GROUP_TITLES } from "../constants/criteria";
import styles from "./WeightSummary.module.css";

// "Your score will focus on": categories grouped by weight level, highest
// first, as chips with each category's share of the total weight. Only
// non-empty groups show. With every level Off the score counts everything
// equally, so the summary says so: one "Counted equally" group.
export default function WeightSummary({ weights, headingId }) {
  const total = CATEGORIES.reduce((n, c) => n + (weights[c.id] ?? 0), 0);
  const allOff = total === 0;

  const groups = [];
  if (allOff) {
    const pct = Math.round(100 / CATEGORIES.length);
    groups.push({
      key: "equal",
      title: "Counted equally",
      items: CATEGORIES.map((c) => ({ ...c, pct })),
    });
  } else {
    for (let level = GROUP_TITLES.length - 1; level >= 0; level--) {
      const items = CATEGORIES.filter((c) => (weights[c.id] ?? 0) === level).map(
        (c) => ({ ...c, pct: level > 0 ? Math.round((level / total) * 100) : null }),
      );
      if (items.length) {
        groups.push({ key: level, title: GROUP_TITLES[level], off: level === 0, items });
      }
    }
  }

  return (
    <div className={styles.summary}>
      <h2 id={headingId} className={styles.heading}>
        Your score will focus on
      </h2>
      <div className={styles.groups}>
        {groups.map(({ key, title, off, items }) => (
          <div key={key}>
            <h3 className={styles.groupTitle}>{title}</h3>
            <ul className={styles.chips}>
              {items.map(({ id, name, Icon, pct }) => (
                // Keyed by group too, so a chip that changes group re-mounts
                // and pops in.
                <li
                  key={`${key}-${id}`}
                  className={`${styles.chip} ${off ? styles.chipOff : ""}`}
                >
                  <Icon size={16} strokeWidth={2} aria-hidden="true" />
                  <span className={styles.chipName}>{name}</span>
                  {pct != null && <span className={styles.pct}>{pct}%</span>}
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
