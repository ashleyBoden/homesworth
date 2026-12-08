import { useId, useRef, useState } from "react";
import { CATEGORIES } from "../../constants/criteria";
import { convertKmToMetres, findNearestPlaces } from "../../utils/distance";
import { NEARBY_RADIUS_KM, nearbyPlaces } from "../../utils/nearby";
import { isSchoolOfType } from "../../utils/schoolTypes";
import PlaceRow from "./PlaceRow";
import PlaceTile from "./PlaceTile";
import card from "./ResultCard.module.css";
import styles from "./SchoolsCard.module.css";

const SCHOOL_TYPES = CATEGORIES.find((c) => c.id === "schools").types;
const SLOTS = ["Closest", "Second closest"];
const SEARCHING = `Searching up to ${NEARBY_RADIUS_KM} km…`;
const PLURALS = {
  primary: "primary schools",
  secondary: "secondary schools",
  nursery: "nurseries",
};

// `schools` are those within 1 km. The closest come from the wider search
// (`nearby`) when there was one. Mobile (`compact`) shows only the closest.
export default function SchoolsCard({
  schools,
  nearby,
  failed,
  compact = false,
  className = "",
}) {
  const slots = compact ? 1 : SLOTS.length;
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
  const ofType = (list) => list.filter((s) => isSchoolOfType(s, type));
  const shown = nearbyPlaces(schools, nearby, "schools");
  const nearest = findNearestPlaces(ofType(shown.places), slots);
  // Only tabs that had too few within 1 km are waiting on the wider search.
  const searching = shown.searching && ofType(schools ?? []).length < slots;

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
        aria-busy={searching || undefined}
        className={`${styles.panel} ${nearest.length === 1 ? styles.single : ""} ${compact ? styles.panelCompact : ""}`}
      >
        {failed ? (
          <p className={card.unavailable}>Couldn't load schools</p>
        ) : nearest.length === 0 ? (
          <p
            className={card.unavailable}
            role={searching ? "status" : undefined}
          >
            {searching
              ? SEARCHING
              : `No ${PLURALS[type]} within ${shown.radiusKm} km`}
          </p>
        ) : compact ? (
          <ul className={card.rows}>
            {nearest.map((school, i) => (
              <PlaceRow
                key={SLOTS[i]}
                label={SLOTS[i]}
                name={school.name}
                detail={convertKmToMetres(school.distance, true)}
              />
            ))}
          </ul>
        ) : (
          nearest.map((school, i) => (
            <PlaceTile
              key={SLOTS[i]}
              label={SLOTS[i]}
              name={school.name}
              detail={convertKmToMetres(school.distance, true)}
            />
          ))
        )}
      </div>
      {searching && nearest.length > 0 && (
        <p className={card.searching} role="status">
          {SEARCHING}
        </p>
      )}
    </section>
  );
}
