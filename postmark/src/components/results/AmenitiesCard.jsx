import { convertKmToMetres, findNearestPlaces } from "../../utils/distance";
import card from "./ResultCard.module.css";
import styles from "./AmenitiesCard.module.css";

const SLOTS = ["Closest", "Second closest"];

function AmenityTile({ name, places, failed }) {
  const nearest = findNearestPlaces(places, 2);

  return (
    <div className={styles.tile}>
      <div className={styles.tileHeader}>
        <h3 className={styles.tileName}>{name}</h3>
        <span className={`${card.bigNumber} ${styles.count}`}>
          {failed ? "–" : (places?.length ?? 0)}
        </span>
      </div>
      {failed ? (
        <p className={styles.message}>Couldn't load {name.toLowerCase()}</p>
      ) : nearest.length === 0 ? (
        <p className={styles.message}>None within 1 km</p>
      ) : (
        <ul className={styles.list}>
          {SLOTS.map((label, i) => {
            const place = nearest[i];
            const placeName = place ? place.name || "Unnamed" : "—";
            return (
              <li key={label} className={styles.row}>
                <div className={styles.rowText}>
                  <p className={card.label}>{label}</p>
                  <p className={card.trunc} title={placeName}>
                    {placeName}
                  </p>
                </div>
                <span className={styles.distance}>
                  {place ? convertKmToMetres(place.distance, true) : ""}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function AmenitiesCard({ overpass, failed, className = "" }) {
  return (
    <section
      className={`${card.card} ${className}`}
      aria-labelledby="amenities-title"
    >
      <div className={card.header}>
        <h2 id="amenities-title" className={card.title}>
          Nearby amenities
        </h2>
        <span className={card.source}>Within 1 km</span>
      </div>
      <div className={styles.tiles}>
        <AmenityTile
          name="Supermarkets"
          places={overpass?.supermarketData}
          failed={failed}
        />
        <AmenityTile name="Gyms" places={overpass?.gymData} failed={failed} />
      </div>
    </section>
  );
}
