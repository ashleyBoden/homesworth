import SearchCtas from "../components/SearchCtas";
import { DEFAULT_CRITERIA, GROUP_TITLES } from "../constants/criteria";
import styles from "./HowItWorks.module.css";

const STEPS = [
  {
    title: "Tell us what matters",
    text: "Set how much each category counts, from Off to Top, or skip it and use our defaults.",
  },
  {
    title: "Search a postcode",
    text: "Enter any UK postcode. We fetch the latest data for that area in a few seconds.",
  },
  {
    title: "Get your score",
    text: "See an overall score out of 10, the detail behind it, and adjust your weightings right on the results page.",
  },
];

// Worked example using the default weights. Overall = weighted average:
// (9.2×4 + 8.7×3 + 4.6×2) / 9 = 8.0
const EXAMPLE = [
  { name: "Commute", weight: DEFAULT_CRITERIA.weights.commute, score: "9.2" },
  { name: "House prices", weight: DEFAULT_CRITERIA.weights.housePrices, score: "8.7" },
  { name: "Crime", weight: DEFAULT_CRITERIA.weights.crime, score: "4.6" },
];

const SOURCES = [
  {
    name: "HM Land Registry",
    covers: "House prices",
    text: "Every recorded sale in England and Wales, used for median prices, trends and recent sales.",
  },
  {
    name: "Police UK",
    covers: "Crime",
    text: "Street-level crime reported around the postcode. Usually a couple of months behind.",
  },
  {
    name: "OpenStreetMap",
    covers: "Getting around, amenities, schools",
    text: "Stations, stops, shops, gyms and schools nearby, mapped by a worldwide community.",
  },
  {
    name: "postcodes.io",
    covers: "Location and commute",
    text: "Finds where a postcode is, which we use to work out the distance to nearby cities.",
  },
];

const DELAYS = [styles.d1, styles.d2, styles.d3];

export default function HowItWorks({ setCriteria }) {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <section className={`${styles.hero} ${styles.in}`}>
          <p className={styles.eyebrow}>How it works</p>
          <h1 className={styles.heading}>
            One score for any postcode, built around you
          </h1>
          <p className={styles.lead}>
            Homesworth pulls together public data on house prices, getting
            around, local amenities, schools and crime, then weighs it by what
            matters to you.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={`${styles.sectionHeading} ${styles.in}`}>Three steps</h2>
          <ol className={`${styles.grid3} ${styles.steps} ${styles.listIn}`}>
            {STEPS.map((step, i) => (
              <li key={step.title} className={`${styles.card} ${styles.in} ${DELAYS[i]}`}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className={styles.cardTitle}>{step.title}</h3>
                  <p className={styles.cardText}>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={`${styles.section} ${styles.grid2} ${styles.scoreSection} ${styles.in}`}>
          <div>
            <h2 className={styles.sectionHeading}>How the score adds up</h2>
            <p className={styles.body}>
              Each category gets its own score out of 10 from the data for that
              postcode. Your overall score is an average of those, weighted by
              the levels you set, so the things you care about most count the
              most.
            </p>
            <p className={styles.body}>
              If some data isn't available for a postcode, we score what we can
              and tell you what's missing, rather than guessing.
            </p>
          </div>
          <div className={styles.example}>
            <p className={styles.exampleLabel}>Example</p>
            <ul className={styles.exampleList}>
              {EXAMPLE.map((row) => (
                <li key={row.name} className={styles.exampleRow}>
                  <span>
                    {row.name}{" "}
                    <span className={styles.exampleLevel}>
                      · {GROUP_TITLES[row.weight]}
                    </span>
                  </span>
                  <span className={styles.exampleScore}>{row.score}</span>
                </li>
              ))}
            </ul>
            <div className={styles.exampleTotal}>
              <span className={styles.exampleTotalLabel}>Overall score</span>
              <span className={styles.exampleTotalScore}>8.0</span>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={`${styles.sectionHeading} ${styles.in}`}>
            Where the data comes from
          </h2>
          <p className={`${styles.sourcesIntro} ${styles.in}`}>
            All free, public data. Nothing about you is stored.
          </p>
          <ul className={`${styles.grid2} ${styles.sources} ${styles.listIn}`}>
            {SOURCES.map((source, i) => (
              <li
                key={source.name}
                className={`${styles.card} ${styles.sourceCard} ${styles.in} ${DELAYS[i % 2]}`}
              >
                <div className={styles.sourceHead}>
                  <h3 className={styles.sourceName}>{source.name}</h3>
                  <p className={styles.sourceCovers}>{source.covers}</p>
                </div>
                <p className={styles.cardText}>{source.text}</p>
              </li>
            ))}
          </ul>
          <p className={`${styles.coverage} ${styles.in}`}>
            <strong>Coverage:</strong> house price data covers England and Wales
            only, so postcodes in Scotland and Northern Ireland are scored on the
            other categories.
          </p>
        </section>

        <section className={`${styles.cta} ${styles.in}`}>
          <h2 className={styles.ctaHeading}>Ready to find your postcode?</h2>
          <SearchCtas
            note={null}
            onSearchWithDefaults={() => setCriteria(DEFAULT_CRITERIA)}
          />
        </section>
      </main>
    </div>
  );
}
