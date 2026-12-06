import SearchCtas from "../components/SearchCtas";
import { DEFAULT_CRITERIA } from "../constants/criteria";
import styles from "./Home.module.css";

export default function Home({ setCriteria }) {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <p className={styles.eyebrow}>UK postcode scoring</p>
        <h1 className={styles.heading}>Find your perfect postcode</h1>
        <p className={styles.description}>
          Score any postcode on the things that matter to you: house prices,
          getting around, amenities and crime.
        </p>
        <SearchCtas
          onSearchWithDefaults={() => setCriteria(DEFAULT_CRITERIA)}
        />
      </main>
    </div>
  );
}
