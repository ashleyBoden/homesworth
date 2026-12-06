import { convertKmToMetres, findNearestPlaces } from "../../utils/distance";
import PlaceTile from "./PlaceTile";
import card from "./ResultCard.module.css";
import styles from "./GettingAroundCard.module.css";

const COULDNT_LOAD = "Couldn't load";
const distance = (km) => convertKmToMetres(km, true);

function nearestTile(places, failed, noneText) {
  if (failed) return { name: COULDNT_LOAD };
  const [nearest] = findNearestPlaces(places, 1);
  if (!nearest) return { name: noneText };
  return { name: nearest.name || "Unnamed", detail: distance(nearest.distance) };
}

export default function GettingAroundCard({
  overpass,
  failed,
  airport,
  className = "",
}) {
  const bus = nearestTile(overpass?.busData, failed, "None within 1 km");
  const train = nearestTile(overpass?.trainData, failed, "None within 3 km");

  const [tramStop] = findNearestPlaces(overpass?.tramData, 1);
  const tram = failed
    ? { name: COULDNT_LOAD }
    : tramStop
      ? {
          name: "Yes",
          detail: [tramStop.name, distance(tramStop.distance)]
            .filter(Boolean)
            .join(" · "),
        }
      : { name: "No", detail: "None within 3 km" };

  return (
    <section
      className={`${card.card} ${className}`}
      aria-labelledby="getting-around-title"
    >
      <h2 id="getting-around-title" className={card.title}>
        Getting around
      </h2>
      <div className={styles.tiles}>
        <PlaceTile label="Closest bus stop" {...bus} />
        <PlaceTile label="Closest train station" {...train} />
        <PlaceTile label="Tram access" {...tram} />
        <PlaceTile
          label="Closest airport"
          name={airport.name}
          detail={distance(airport.distance)}
        />
      </div>
    </section>
  );
}
