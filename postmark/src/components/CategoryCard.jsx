import { useId } from "react";
import { ChevronDown } from "lucide-react";
import WeightSlider from "./WeightSlider";
import styles from "./CategoryCard.module.css";

// One criteria category: icon, name, description and its weight slider.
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
  const sliderId = `${baseId}-weight`;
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
              <label htmlFor={sliderId}>{name}</label>
            </h2>
            <p className={styles.description}>{description}</p>
          </div>
        </div>
        <div className={styles.slider}>
          <WeightSlider id={sliderId} value={weight} onChange={onWeightChange} />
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
