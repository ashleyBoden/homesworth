import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import CategoryCard from "../components/CategoryCard";
import WeightSummary from "../components/WeightSummary";
import SearchBar from "../components/SearchBar";
import CriteriaBottomBar from "../components/CriteriaBottomBar";
import useMediaQuery, { MOBILE_QUERY } from "../hooks/useMediaQuery";
import { CATEGORIES, DEFAULT_CRITERIA } from "../constants/criteria";
import styles from "./Criteria.module.css";

export default function Criteria({ criteria, setCriteria }) {
  const [openTypes, setOpenTypes] = useState({});
  const [searching, setSearching] = useState(false);
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const { weights, types } = criteria;

  const setWeight = (id, value) =>
    setCriteria({ ...criteria, weights: { ...weights, [id]: value } });

  const toggleType = (categoryId, typeId) =>
    setCriteria({
      ...criteria,
      types: {
        ...types,
        [categoryId]: {
          ...types[categoryId],
          [typeId]: !types[categoryId]?.[typeId],
        },
      },
    });

  const reset = () => {
    setCriteria(DEFAULT_CRITERIA);
    setOpenTypes({});
  };

  return (
    <main className={`${styles.main} ${styles.page}`}>
      <div className={styles.titleRow}>
        {isMobile ? (
          <Link className={styles.backArrow} to="/" aria-label="Back">
            <ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        ) : (
          <Link className={styles.back} to="/">
            <span aria-hidden="true">←</span> Back
          </Link>
        )}
        <h1 className={styles.heading}>Set your criteria</h1>
      </div>
      {!isMobile && (
        <p className={styles.description}>
          Tell us how much each thing matters. Higher weights pull the overall
          score towards that category.
        </p>
      )}

      <div className={styles.layout}>
        <div className={styles.cards}>
          {CATEGORIES.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              weight={weights[category.id] ?? 0}
              onWeightChange={(value) => setWeight(category.id, value)}
              types={types[category.id]}
              onTypeToggle={(typeId) => toggleType(category.id, typeId)}
              typesOpen={!!openTypes[category.id]}
              onToggleTypesOpen={() =>
                setOpenTypes({
                  ...openTypes,
                  [category.id]: !openTypes[category.id],
                })
              }
            />
          ))}
        </div>

        {isMobile ? (
          <>
            <button type="button" className={styles.reset} onClick={reset}>
              Reset to defaults
            </button>
            <CriteriaBottomBar weights={weights} />
          </>
        ) : (
          <aside className={styles.aside}>
            <WeightSummary weights={weights} />
            {searching ? (
              <div className={styles.search}>
                <SearchBar autoFocus />
              </div>
            ) : (
              <button
                type="button"
                className={styles.primary}
                onClick={() => setSearching(true)}
              >
                Search with these weights
              </button>
            )}
            <button type="button" className={styles.reset} onClick={reset}>
              Reset to defaults
            </button>
          </aside>
        )}
      </div>
    </main>
  );
}
