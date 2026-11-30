import styles from "./Amenity.module.css";
import { convertKmToMetres } from "../utils/distance";

export default function AmenityRow({ rowName, count, nearest, failed }) {
  return (
    <div className={styles.mobileAmenitiesCard}>
      <p className={styles.amenityName}>{rowName}</p>

      {failed ? (
        <p className={styles.noAmenityFound}>
          Couldn't load {rowName} data. Please try again later.
        </p>
      ) : count > 0 ? (
        <>
          <p className={styles.amenityCount}>{count}</p>
          <p className={styles.closestAmenityName}>{nearest.name}</p>
          <p className={styles.closestAmenityDistance}>
            {convertKmToMetres(nearest.distance, true)}
          </p>
        </>
      ) : (
        <p className={styles.noAmenityFound}>
          No {rowName} have been found within 1 km.
        </p>
      )}
    </div>
  );
}
