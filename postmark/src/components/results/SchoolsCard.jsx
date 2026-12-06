import { useId, useRef, useState } from "react";
import { CATEGORIES } from "../../constants/criteria";
import { convertKmToMetres, findNearestPlaces } from "../../utils/distance";
import PlaceTile from "./PlaceTile";
import card from "./ResultCard.module.css";
import styles from "./SchoolsCard.module.css";

const SCHOOL_TYPES = CATEGORIES.find((c) => c.id === "schools").types;
const SLOTS = ["Closest", "Second closest"];

export default function SchoolsCard({ schools, failed, className = "" }) {
  const [tab, setTab] = useState(0);
  const tabRefs = useRef([]);
  const baseId = useId();
  const tabId = (i) => `${baseId}-tab-${i}`;
  const panelId = `${baseId}-panel`;

  const selectTab = (i) => {
    const next = (i + SCHOOL_TYPES.length) % SCHOOL_TYPES.length;
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  const onKeyDown = (e) => {
    const moves = {
      ArrowRight: tab + 1,
      ArrowLeft: tab - 1,
      Home: 0,
      End: SCHOOL_TYPES.length - 1,
    };
    if (e.key in moves) {
      e.preventDefault();
      selectTab(moves[e.key]);
    }
  };

  // Same rule as scoring: a school whose type couldn't be worked out counts
  // towards every type.
  const type = SCHOOL_TYPES[tab].id;
  const nearest = findNearestPlaces(
    (schools ?? []).filter((s) => !s.types?.length || s.types.includes(type)),
    2,
  );

  return (
    <section
      className={`${card.card} ${className}`}
      aria-labelledby="schools-title"
    >
      <h2 id="schools-title" className={card.title}>
        Schools
      </h2>

      <div
        role="tablist"
        aria-label="School type"
        className={styles.tabs}
        data-tab={tab}
      >
        <span aria-hidden="true" className={styles.indicator} />
        {SCHOOL_TYPES.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => (tabRefs.current[i] = el)}
            type="button"
            role="tab"
            id={tabId(i)}
            aria-selected={i === tab}
            aria-controls={panelId}
            tabIndex={i === tab ? 0 : -1}
            className={styles.tab}
            onClick={() => setTab(i)}
            onKeyDown={onKeyDown}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div
        key={tab}
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabId(tab)}
        className={styles.panel}
      >
        {failed ? (
          <p className={card.unavailable}>Couldn't load schools</p>
        ) : nearest.length === 0 ? (
          <p className={card.unavailable}>None found within 1 km</p>
        ) : (
          SLOTS.map((label, i) => (
            <PlaceTile
              key={label}
              label={label}
              name={nearest[i] ? nearest[i].name || "Unnamed school" : "—"}
              detail={
                nearest[i]
                  ? convertKmToMetres(nearest[i].distance, true)
                  : "None within 1 km"
              }
            />
          ))
        )}
      </div>
    </section>
  );
}
