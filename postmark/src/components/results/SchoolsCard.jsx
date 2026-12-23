import { useId, useRef, useState } from "react";
import { CATEGORIES } from "../../constants/criteria";
import useSpecialSchools from "../../hooks/useSpecialSchools";
import { convertKmToMetres, findNearestPlaces } from "../../utils/distance";
import { NEARBY_RADIUS_KM, nearbyPlaces } from "../../utils/nearby";
import { isSchoolInList } from "../../utils/schoolTypes";
import PlaceRow from "./PlaceRow";
import PlaceTile from "./PlaceTile";
import SchoolFilterMenu from "./SchoolFilterMenu";
import card from "./ResultCard.module.css";
import styles from "./SchoolsCard.module.css";

const SCHOOL_TYPES = CATEGORIES.find((c) => c.id === "schools").types;
const SLOTS = ["Closest", "Second closest"];
const SEARCHING = `Searching up to ${NEARBY_RADIUS_KM} km…`;
const SEARCHING_FURTHER = "Searching further out…";
const SPECIAL_FAILED = "Couldn't load special schools";
const PLURALS = {
  primary: "primary schools",
  secondary: "secondary schools",
  nursery: "nurseries",
};

// "No nursery-age special schools within 50 km"
const noSpecial = (type, km) =>
  `No ${type}-age special schools within ${km} km`;

// `schools` are those within 1 km. The closest mainstream ones come from the
// wider 5 km search (`nearby`) when there was one; special schools have their
// own search further out (useSpecialSchools). `filter` is "mainstream",
// "special" or "both". Mobile (`compact`) shows one school, or one of each
// for Both.
export default function SchoolsCard({
  schools,
  nearby,
  failed,
  latitude,
  longitude,
  filter = "mainstream",
  onFilterChange,
  compact = false,
  className = "",
}) {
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

  const type = SCHOOL_TYPES[tab].id;
  const both = filter === "both";
  const slots = both || compact ? 1 : SLOTS.length;
  const distance = (school) => {
    const text = convertKmToMetres(school.distance, true);
    return compact ? text.replace(/ metres$/, " m") : text;
  };

  // Mainstream: as before, without special schools. A school whose type
  // couldn't be worked out counts towards every type, as in scoring.
  const ofType = (list) =>
    list.filter((s) => isSchoolInList(s, "mainstream", type));
  const shown = nearbyPlaces(schools, nearby, "schools");
  const mainstream = findNearestPlaces(ofType(shown.places), slots);
  // Only tabs that had too few within 1 km are waiting on the wider search.
  const mainstreamSearching =
    shown.searching && ofType(schools ?? []).length < slots;

  const special = useSpecialSchools({
    latitude,
    longitude,
    schools,
    nearby,
    active: filter !== "mainstream" && !failed,
    type,
    slots,
  });

  // "Searching further out…" is only for the wider search (50 and 200 km),
  // which runs when there's no special school within 5 km. The first search,
  // up to 5 km, reads like the mainstream one.
  const widerSearch =
    special.status === "searching" && special.searchingKm > NEARBY_RADIUS_KM;
  const specialSearching = widerSearch ? SEARCHING_FURTHER : SEARCHING;

  // Read out when the special schools search changes; the chosen filter is
  // read out with the menu button's name as focus returns to it.
  const announcement =
    filter === "mainstream" || failed
      ? ""
      : special.status === "searching"
        ? widerSearch
          ? "Searching further out for special schools"
          : `Searching up to ${NEARBY_RADIUS_KM} km for special schools`
        : special.status === "failed"
          ? SPECIAL_FAILED
          : special.status === "done" && !special.places.length
            ? noSpecial(type, special.radiusKm)
            : "";

  const busy =
    !failed &&
    (filter === "special"
      ? special.status === "searching"
      : filter === "both"
        ? special.status === "searching" || mainstreamSearching
        : mainstreamSearching);

  const retry = (
    <button type="button" className={styles.retry} onClick={special.retry}>
      Try again
    </button>
  );

  // The schools to show, each { label, name, detail, action }.
  let items = [];
  let message = null;

  if (failed) {
    message = <p className={card.unavailable}>Couldn't load schools</p>;
  } else if (filter === "mainstream") {
    if (mainstream.length === 0) {
      message = (
        <p className={card.unavailable}>
          {mainstreamSearching
            ? SEARCHING
            : `No ${PLURALS[type]} within ${shown.radiusKm} km`}
        </p>
      );
    }
    items = mainstream.map((s, i) => school(SLOTS[i], s));
  } else if (filter === "special") {
    // Any already found (within 1 km) show, with a note while the search
    // goes on for more; otherwise one of these messages fills the panel.
    if (special.places.length) {
      message = null;
    } else if (special.status === "searching" && !widerSearch) {
      message = <p className={card.unavailable}>{SEARCHING}</p>;
    } else if (special.status === "searching") {
      message = (
        <div className={styles.notice}>
          <p className={styles.noticeTitle}>{SEARCHING_FURTHER}</p>
          <p className={styles.noticeDetail}>
            {noSpecial(type, special.radiusKm)}
          </p>
        </div>
      );
    } else if (special.status === "failed") {
      message = (
        <div className={styles.notice}>
          <p className={styles.noticeTitle}>{SPECIAL_FAILED}</p>
          {retry}
        </div>
      );
    } else {
      message = (
        <p className={card.unavailable}>{noSpecial(type, special.radiusKm)}</p>
      );
    }
    items = special.places.map((s, i) => school(SLOTS[i], s));
  } else {
    // Both: the closest of each, so neither hides the other. The mainstream
    // one shows straight away.
    const [closestMainstream] = mainstream;
    const [closestSpecial] = special.places;
    items = [
      closestMainstream
        ? school("Closest mainstream", closestMainstream)
        : {
            label: "Closest mainstream",
            name: mainstreamSearching
              ? SEARCHING
              : `None within ${shown.radiusKm} km`,
          },
      closestSpecial
        ? school("Closest special school", closestSpecial)
        : special.status === "searching"
          ? { label: "Closest special school", name: specialSearching }
          : special.status === "failed"
            ? {
                label: "Closest special school",
                name: SPECIAL_FAILED,
                action: retry,
              }
            : {
                label: "Closest special school",
                name: `None within ${special.radiusKm} km`,
              },
    ];
  }

  function school(label, s) {
    return { label, name: s.name, detail: distance(s) };
  }

  const Item = compact ? PlaceRow : PlaceTile;
  const list = items.map((item) => (
    <Item
      key={item.label}
      label={item.label}
      name={item.name}
      detail={item.detail}
    >
      {item.action}
    </Item>
  ));

  return (
    <section
      className={`${card.card} ${styles.card} ${className}`}
      aria-labelledby="schools-title"
    >
      <div className={styles.header}>
        <h2 id="schools-title" className={card.title}>
          Schools
        </h2>
        <SchoolFilterMenu value={filter} onChange={onFilterChange} />
      </div>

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
        key={`${tab}-${filter}`}
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabId(tab)}
        aria-busy={busy || undefined}
        className={`${styles.panel} ${items.length === 1 ? styles.single : ""} ${compact ? styles.panelCompact : ""}`}
      >
        {message ?? (compact ? <ul className={card.rows}>{list}</ul> : list)}
      </div>
      {!failed &&
        !message &&
        (filter === "special"
          ? special.status === "searching"
          : filter === "mainstream" && mainstreamSearching) && (
          <p className={card.searching} role="status">
            {SEARCHING}
          </p>
        )}
      <p className={styles.srOnly} role="status">
        {announcement}
      </p>
    </section>
  );
}
