import { useId } from "react";
import { ChevronDown } from "lucide-react";
import LevelBar from "./LevelBar";
import { LEVELS } from "../constants/criteria";
import styles from "./CategoryCard.module.css";

// One criteria category: icon, name, description and its level bar.
// Categories with sub-types (Amenities, Schools) get a collapsible list of
// switches to choose which types count.
export default function CategoryCard({
  category,
  weight,
  onWeightChange,
  types,
  onTypeToggle,
  typesOpen,
  onToggleTypesOpen,
}) {
  const baseId = useId();
  const nameId = `${baseId}-name`;
  const typesId = `${baseId}-types`;
  const { name, description, Icon } = category;
  const subTypes = category.types ?? [];
  const onCount = subTypes.filter((t) => types?.[t.id]).length;

  return (
    <section className={styles.card}>
      <div className={styles.row}>
        <div className={styles.info}>
          <span className={styles.iconTile} aria-hidden="true">
            <Icon size={24} strokeWidth={2} />
          </span>
          <div className={styles.text}>
            <h2 className={styles.name}>
              <span id={nameId}>{name}</span>
              {/* Mobile hides the names under the bar, so show the chosen one here. */}
              <span
                aria-hidden="true"
                className={`${styles.levelName} ${weight === 0 ? styles.levelOff : ""}`}
              >
                {LEVELS[weight]}
              </span>
            </h2>
            <p className={styles.description}>{description}</p>
          </div>
        </div>
        <div className={styles.levels}>
          <LevelBar
            value={weight}
            onChange={onWeightChange}
            labelledBy={nameId}
            showLabels
          />
        </div>
      </div>

      {subTypes.length > 0 && (
        <>
          <button
            type="button"
            className={styles.more}
            aria-expanded={typesOpen}
            aria-controls={typesId}
            onClick={onToggleTypesOpen}
          >
            Choose types ({onCount} of {subTypes.length})
            <ChevronDown
              size={14}
              strokeWidth={2.4}
              aria-hidden="true"
              className={`${styles.chevron} ${typesOpen ? styles.chevronOpen : ""}`}
            />
          </button>
          <div id={typesId} className={styles.types} hidden={!typesOpen}>
            {subTypes.map((t) => {
              const on = !!types?.[t.id];
              return (
                <button
                  key={t.id}
                  type="button"
                  role="switch"
                  aria-checked={on}
                  className={styles.switch}
                  onClick={() => onTypeToggle(t.id)}
                >
                  <span
                    className={`${styles.track} ${on ? styles.trackOn : ""}`}
                    aria-hidden="true"
                  >
                    <span className={styles.knob} />
                  </span>
                  {t.name}
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
