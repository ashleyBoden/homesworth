import { convertKmToMetres, findNearestPlaces } from "../../utils/distance";
import { NEARBY_RADIUS_KM, isNamed, nearbyPlaces } from "../../utils/nearby";
import PlaceRow from "./PlaceRow";
import card from "./ResultCard.module.css";
import styles from "./AmenitiesCard.module.css";

const SLOTS = ["Closest", "Second closest"];
const SEARCHING = `Searching up to ${NEARBY_RADIUS_KM} km…`;

// `places` are those within 1 km, for the count. The closest rows come from
// the wider search when there was one.
function AmenityTile({ name, category, places, nearby, failed }) {
  const shown = nearbyPlaces(places, nearby, category);
  const nearest = findNearestPlaces(shown.places, SLOTS.length);

  return (
    <div className={styles.tile} aria-busy={shown.searching || undefined}>
      <div className={styles.tileHeader}>
        <h3 className={styles.tileName}>{name}</h3>
        {/* A big "0" would contradict closest places further out, so say it. */}
        {!failed && !places?.length ? (
          <span className={styles.noneNearby}>None within 1 km</span>
        ) : (
          <span className={`${card.bigNumber} ${styles.count}`}>
            {failed ? "–" : places.length}
          </span>
        )}
      </div>
      {failed ? (
        <p className={styles.message}>Couldn't load {name.toLowerCase()}</p>
      ) : nearest.length === 0 ? (
        <p
          className={styles.message}
          role={shown.searching ? "status" : undefined}
        >
          {shown.searching
            ? SEARCHING
            : `No ${name.toLowerCase()} within ${shown.radiusKm} km`}
        </p>
      ) : (
        <>
          <ul className={styles.list}>
            {nearest.map((place, i) => {
              const placeName = place.name;
              return (
                <li key={SLOTS[i]} className={styles.row}>
                  <div className={styles.rowText}>
                    <p className={card.label}>{SLOTS[i]}</p>
                    <p className={card.trunc} title={placeName}>
                      {placeName}
                    </p>
                  </div>
                  <span className={styles.distance}>
                    {convertKmToMetres(place.distance, true)}
                  </span>
                </li>
              );
            })}
          </ul>
          {shown.searching && (
            <p className={card.searching} role="status">
              {SEARCHING}
            </p>
          )}
        </>
      )}
    </div>
  );
}

// Mobile: the count sits in the heading ("5 within 1 km") and only the
// closest place is shown.
function AmenityCompact({ name, category, places, nearby, failed }) {
  const shown = nearbyPlaces(places, nearby, category);
  const [closest] = findNearestPlaces(shown.places, 1);
  // With one named place within 1 km, the wider search can't change it.
  const searching = shown.searching && !(places ?? []).some(isNamed);
  const count = places?.length
    ? `${places.length} within 1 km`
    : "None within 1 km";

  return (
    <div className={styles.compact} aria-busy={searching || undefined}>
      <div className={styles.compactHeader}>
        <h3 className={styles.compactName}>{name}</h3>
        {!failed && <span className={styles.compactCount}>{count}</span>}
      </div>
      {failed ? (
        <p className={styles.compactMessage}>
          Couldn't load {name.toLowerCase()}
        </p>
      ) : !closest ? (
        <p
          className={styles.compactMessage}
          role={searching ? "status" : undefined}
        >
          {searching
            ? SEARCHING
            : `No ${name.toLowerCase()} within ${shown.radiusKm} km`}
        </p>
      ) : (
        <ul className={`${card.rows} ${styles.compactList}`}>
          <PlaceRow
            label={SLOTS[0]}
            name={closest.name}
            detail={convertKmToMetres(closest.distance, true)}
          />
        </ul>
      )}
    </div>
  );
}

export default function AmenitiesCard({
  overpass,
  nearby,
  failed,
  compact = false,
  className = "",
}) {
  const Amenity = compact ? AmenityCompact : AmenityTile;
  return (
    <section
      className={`${card.card} ${className}`}
      aria-labelledby="amenities-title"
    >
      <div className={card.header}>
        <h2 id="amenities-title" className={card.title}>
          Nearby amenities
        </h2>
        {!compact && <span className={card.source}>Counts within 1 km</span>}
      </div>
      <div className={compact ? undefined : styles.tiles}>
        <Amenity
          name="Supermarkets"
          category="supermarkets"
          places={overpass?.supermarketData}
          nearby={nearby}
          failed={failed}
        />
        <Amenity
          name="Gyms"
          category="gyms"
          places={overpass?.gymData}
          nearby={nearby}
          failed={failed}
        />
      </div>
    </section>
  );
}
