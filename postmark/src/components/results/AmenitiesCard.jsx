import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  convertKmToMetres,
  findNearestPlaces,
  shortDistance,
} from "../../utils/distance";
import { NEARBY_RADIUS_KM, isNamed } from "../../utils/nearby";
import card from "./ResultCard.module.css";
import styles from "./AmenitiesCard.module.css";

const TYPES = [
  {
    id: "supermarkets",
    dataKey: "supermarketData",
    title: "Supermarkets",
    label: "Supermarket",
    singular: "supermarket",
    plural: "supermarkets",
  },
  {
    id: "gyms",
    dataKey: "gymData",
    title: "Gyms",
    label: "Gym",
    singular: "gym",
    plural: "gyms",
  },
];
const SLOTS = ["Closest", "Second closest"];
// A mobile row shows the closest place, and up to three more when it's open.
const MORE_PLACES = 3;
const SEARCHING = "Searching further out…";
const NONE_NEARBY = "None within 1 km";

// What to show for one amenity type, from the 1 km places and its wider search
// (`wider`, from useWiderAmenities):
// - `places`: every place that can be shown, nearest first
// - `count`: how many are within 1 km, which the wider search never changes
// - `message`: the text to show when there are no places, or a note to go
//   with the ones there are
// - `canRetry`: whether the message needs a Try again button
function amenityState(type, overpass, wider, failed) {
  if (failed) {
    return { places: [], count: 0, message: `Couldn't load ${type.plural}` };
  }

  const within1km = overpass?.[type.dataKey] ?? [];
  const { status, places: within5km } = wider[type.id];
  // Places without a name are counted but never shown. A different server can
  // answer the wider search, so if it has none, keep what's within 1 km.
  const named = within5km.filter(isNamed);
  const shown = named.length ? named : within1km.filter(isNamed);
  const state = {
    places: findNearestPlaces(shown, shown.length),
    count: within1km.length,
  };

  if (status === "searching") {
    return { ...state, searching: true, message: SEARCHING };
  }
  if (status === "failed") {
    const what = shown.length ? `more ${type.plural}` : type.plural;
    return { ...state, canRetry: true, message: `Couldn't load ${what}` };
  }
  if (shown.length) return state;
  return {
    ...state,
    // Any found so far have no name, so "None" would be wrong.
    message:
      within1km.length || within5km.length
        ? `No named ${type.plural} within ${NEARBY_RADIUS_KM} km`
        : `None within ${NEARBY_RADIUS_KM} km`,
  };
}

function RetryButton({ type, onRetry, className }) {
  return (
    <button
      type="button"
      className={className}
      aria-label={`Try again to load ${type.plural}`}
      onClick={onRetry}
    >
      Try again
    </button>
  );
}

// Desktop: a tile with the count and the two closest places.
function AmenityTile({ type, state, failed, onRetry }) {
  const { places, count, message, searching, canRetry } = state;

  return (
    <div className={styles.tile} aria-busy={searching || undefined}>
      <div className={styles.tileHeader}>
        <h3 className={styles.tileName}>{type.title}</h3>
        {/* A big "0" would contradict closest places further out, so say it. */}
        {!failed && count === 0 ? (
          <span className={styles.noneNearby}>{NONE_NEARBY}</span>
        ) : (
          <span className={`${card.bigNumber} ${styles.count}`}>
            {failed ? "–" : count}
          </span>
        )}
      </div>
      {places.length > 0 && (
        <ul className={styles.list}>
          {places.slice(0, SLOTS.length).map((place, i) => (
            <li key={SLOTS[i]} className={styles.row}>
              <div className={styles.rowText}>
                <p className={card.label}>{SLOTS[i]}</p>
                <p className={card.trunc} title={place.name}>
                  {place.name}
                </p>
              </div>
              <span className={styles.distance}>
                {convertKmToMetres(place.distance, true)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {message && (
        <div className={places.length ? styles.note : styles.message}>
          <p role="status">{message}</p>
          {canRetry && (
            <RetryButton type={type} onRetry={onRetry} className={card.retry} />
          )}
        </div>
      )}
    </div>
  );
}

// Mobile (docs/design/amenitiescard): the closest place in a row, which opens
// to show the next closest and the count.
function AmenityRow({ type, state, open, onToggle, onRetry }) {
  const panelId = useId();
  const { places, count, message, searching, canRetry } = state;

  if (places.length === 0) {
    return (
      <div
        className={`${styles.item} ${styles.line} ${styles.statusLine}`}
        aria-busy={searching || undefined}
      >
        <div className={styles.lineText} role="status">
          <h3 className={styles.typeLabel}>{type.label}</h3>
          <p className={styles.statusText}>{message}</p>
        </div>
        {canRetry && (
          <RetryButton
            type={type}
            onRetry={onRetry}
            className={styles.rowRetry}
          />
        )}
      </div>
    );
  }

  const [closest, ...others] = places;
  const more = others.slice(0, MORE_PLACES);
  // The spaces keep the words apart when a screen reader reads the button.
  const line = (
    <>
      <span className={styles.lineText}>
        <span className={styles.typeLabel}>{type.label}</span>{" "}
        <span className={styles.placeName}>{closest.name}</span>
      </span>{" "}
      <span className={styles.lineDistance}>
        {shortDistance(closest.distance)}
      </span>
    </>
  );

  if (more.length === 0) {
    return (
      <div className={styles.item}>
        <h3 className={`${styles.heading} ${styles.line}`}>{line}</h3>
      </div>
    );
  }

  return (
    <div className={styles.item}>
      <h3 className={styles.heading}>
        <button
          type="button"
          className={`${styles.line} ${styles.toggle}`}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
        >
          {line}
          <ChevronDown
            size={16}
            strokeWidth={2.4}
            aria-hidden="true"
            className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`}
          />
        </button>
      </h3>
      <div id={panelId} className={styles.panel} hidden={!open}>
        <ul className={styles.more}>
          {more.map((place) => (
            <li
              key={`${place.lat},${place.lon},${place.name}`}
              className={styles.morePlace}
            >
              <span className={styles.moreName}>{place.name}</span>{" "}
              <span className={styles.moreDistance}>
                {shortDistance(place.distance)}
              </span>
            </li>
          ))}
        </ul>
        <p className={styles.panelCount}>
          {count === 0
            ? NONE_NEARBY
            : `${count} ${count === 1 ? type.singular : type.plural} within 1 km`}
        </p>
      </div>
    </div>
  );
}

// `overpass` has the places within 1 km, for the counts. `wider` is the 5 km
// search for types with too few of them (useWiderAmenities). `failed` means
// the 1 km search failed, so there's nothing to widen or retry here.
export default function AmenitiesCard({
  overpass,
  wider,
  failed,
  compact = false,
  className = "",
}) {
  // The mobile row that's open, by type. One at a time.
  const [openType, setOpenType] = useState(null);

  return (
    <section
      className={`${card.card} ${compact ? styles.compactCard : ""} ${className}`}
      aria-labelledby="amenities-title"
    >
      <div className={card.header}>
        <h2 id="amenities-title" className={card.title}>
          Nearby amenities
        </h2>
        {!compact && <span className={card.source}>Counts within 1 km</span>}
      </div>
      <div className={compact ? styles.items : styles.tiles}>
        {TYPES.map((type) => {
          const state = amenityState(type, overpass, wider, failed);
          return compact ? (
            <AmenityRow
              key={type.id}
              type={type}
              state={state}
              open={openType === type.id}
              onToggle={() =>
                setOpenType(openType === type.id ? null : type.id)
              }
              onRetry={wider.retry}
            />
          ) : (
            <AmenityTile
              key={type.id}
              type={type}
              state={state}
              failed={failed}
              onRetry={wider.retry}
            />
          );
        })}
      </div>
    </section>
  );
}
