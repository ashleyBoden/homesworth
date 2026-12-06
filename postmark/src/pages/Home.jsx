import SearchCtas from "../components/SearchCtas";
import styles from "./Home.module.css";

export default function Home() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <p className={styles.eyebrow}>UK postcode scoring</p>
        <h1 className={styles.heading}>Find your perfect postcode</h1>
        <p className={styles.description}>
          Score any postcode on the things that matter to you: house prices,
          getting around, amenities and crime.
        </p>
        <SearchCtas />
      </main>
    </div>
  );
}
