import { convertKmToMetres } from "../../utils/distance";
import card from "./ResultCard.module.css";
import styles from "./CommutingCard.module.css";

export default function CommutingCard({ cities, className = "" }) {
  return (
    <section
      className={`${card.card} ${className}`}
      aria-labelledby="commuting-title"
    >
      <h2 id="commuting-title" className={card.title}>
        Commuting
      </h2>
      <p className={card.subtitle}>Distance to nearby cities</p>
      <ul className={styles.list}>
        {cities.map((city, i) => (
          <li
            key={city.name}
            className={`${styles.row} ${i === 0 ? styles.nearest : ""}`}
          >
            <span className={styles.name}>{city.name}</span>
            <span className={styles.distance}>
              {convertKmToMetres(city.distance, true)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
