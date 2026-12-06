// Amenities and schools are counted and scored within 1 km. When there are
// fewer than two of a type within 1 km, the nearest places are looked for
// within this wider radius instead.
export const NEARBY_RADIUS_KM = 5;
const COUNT_RADIUS_KM = 1;

// Which places to show as the nearest for one category ("supermarkets",
// "gyms" or "schools"), given the 1 km `places` and the state of the wider
// search, `nearby`: { status: "loading" | "done" | "failed", widened, ...lists }.
//
// `radiusKm` is how far has actually been searched, for "No … within" messages.
// It is only 5 km once the wider search for this category has succeeded.
export function nearbyPlaces(places, nearby, category) {
  const widened = nearby?.widened?.[category];
  if (widened && nearby.status === "done") {
    return {
      places: nearby[category] ?? [],
      searching: false,
      radiusKm: NEARBY_RADIUS_KM,
    };
  }
  return {
    places: places ?? [],
    searching: Boolean(widened) && nearby.status === "loading",
    radiusKm: COUNT_RADIUS_KM,
  };
}
