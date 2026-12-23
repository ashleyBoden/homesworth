import { CATEGORIES } from "../constants/criteria";
import { isSchoolInList } from "./schoolTypes";

const clamp10 = (n) => Math.min(10, Math.max(0, n));

// Stops and stations are searched within 3 km. Amenities and schools are
// scored on what's within 1 km only; the wider search used to show the
// nearest places when there are few nearby never reaches the score.
const TRANSPORT_RADIUS_KM = 3;
const AMENITY_RADIUS_KM = 1;

// How many of each place type within 1 km counts as "plenty".
const AMENITY_CAPS = { supermarkets: 3, gyms: 2 };
const SCHOOL_CAP = 2;

function housePricesScore(currentPrice, priceChange) {
  if (!currentPrice) return null;
  const affordabilityScore = Math.max(0, 10 - (currentPrice / 800000) * 10);
  const trendScore =
    priceChange == null || Number.isNaN(priceChange)
      ? 5
      : priceChange > 0
        ? 10
        : priceChange < 0
          ? 0
          : 5;
  return affordabilityScore * 0.7 + trendScore * 0.3;
}

function commuteScore(nearestCityDistance) {
  return nearestCityDistance != null
    ? Math.max(0, 10 - (nearestCityDistance / 80) * 10)
    : null;
}

function crimeScore(total) {
  return total != null ? Math.max(0, 10 - (total / 500) * 10) : null;
}

const nearestDistance = (places) =>
  places.length ? Math.min(...places.map((p) => p.distance)) : null;

// Closer is better: the nearest train station, halt or tram stop.
function transportScore(overpass) {
  if (!overpass) return null;
  const nearest = nearestDistance([
    ...(overpass.trainData ?? []),
    ...(overpass.tramData ?? []),
  ]);
  if (nearest == null) return 0;
  return clamp10(10 * (1 - nearest / TRANSPORT_RADIUS_KM));
}

// Half for how many there are (up to `cap`), half for how close the nearest is.
function proximityScore(places, cap) {
  const countScore = Math.min(places.length / cap, 1) * 10;
  const nearest = nearestDistance(places);
  const distanceScore =
    nearest == null ? 0 : clamp10(10 * (1 - nearest / AMENITY_RADIUS_KM));
  return countScore * 0.5 + distanceScore * 0.5;
}

const average = (scores) =>
  scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;

const enabledTypes = (types = {}) =>
  Object.keys(types).filter((id) => types[id]);

function amenitiesScore(overpass, types) {
  if (!overpass) return null;
  const placesByType = {
    supermarkets: overpass.supermarketData ?? [],
    gyms: overpass.gymData ?? [],
  };
  return average(
    enabledTypes(types).map((id) =>
      proximityScore(placesByType[id], AMENITY_CAPS[id]),
    ),
  );
}

// One list of schools ("mainstream" or "special"), averaged over the chosen
// age types. Mainstream schools whose type couldn't be worked out count
// towards every type; special schools use their ages (specialSchoolTypes).
function schoolListScore(schools, types, list) {
  return average(
    enabledTypes(types).map((id) =>
      proximityScore(
        schools.filter((s) => isSchoolInList(s, list, id)),
        SCHOOL_CAP,
      ),
    ),
  );
}

// Follows the Schools card's filter. Both averages the mainstream and special
// scores. Like the other places, only schools within 1 km are scored, so the
// wider special schools search never changes it.
function schoolsScore(overpass, types, filter = "mainstream") {
  if (!overpass) return null;
  const schools = overpass.schoolData ?? [];
  if (filter === "both") {
    return average(
      ["mainstream", "special"]
        .map((list) => schoolListScore(schools, types, list))
        .filter((score) => score != null),
    );
  }
  return schoolListScore(
    schools,
    types,
    filter === "special" ? "special" : "mainstream",
  );
}

// Each category is scored independently from its own input. A missing input
// gives a null score for that category only. The overall score is a weighted
// average of the counted categories that could be scored; if every weight is
// Off, every category counts equally. `categories[].weight` is the weight
// actually used.
export function calculateScores(data, criteria) {
  const {
    currentPrice,
    priceChange,
    total,
    nearestCityDistance,
    overpass,
    schoolFilter,
  } = data;
  const { weights, types } = criteria;

  const scoresById = {
    housePrices: housePricesScore(currentPrice, priceChange),
    commute: commuteScore(nearestCityDistance),
    transport: transportScore(overpass),
    amenities: amenitiesScore(overpass, types.amenities),
    schools: schoolsScore(overpass, types.schools, schoolFilter),
    crime: crimeScore(total),
  };

  const allOff = CATEGORIES.every((c) => !weights[c.id]);
  // A category with sub-types but none chosen isn't counted at all, rather
  // than being reported as unavailable.
  const noTypesChosen = (c) =>
    c.types && enabledTypes(types[c.id]).length === 0;

  const categories = CATEGORIES.map((c) => ({
    id: c.id,
    name: c.name,
    score: scoresById[c.id],
    weight: noTypesChosen(c) ? 0 : allOff ? 1 : (weights[c.id] ?? 0),
  }));

  const counted = categories.filter((c) => c.weight > 0);
  const scored = counted.filter((c) => c.score != null);
  const totalWeight = scored.reduce((sum, c) => sum + c.weight, 0);
  const overallScore =
    totalWeight > 0
      ? scored.reduce((sum, c) => sum + c.score * c.weight, 0) / totalWeight
      : null;

  return {
    housePricesScore: scoresById.housePrices,
    commuteScore: scoresById.commute,
    transportScore: scoresById.transport,
    amenitiesScore: scoresById.amenities,
    schoolsScore: scoresById.schools,
    crimeScore: scoresById.crime,
    overallScore,
    categories,
    scoredCount: scored.length,
    totalCount: counted.length,
    missingCategories: counted
      .filter((c) => c.score == null)
      .map((c) => c.name),
  };
}
