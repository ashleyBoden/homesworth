// Amenities and schools are counted and scored within 1 km. When there are too
// few of a type within 1 km, the nearest places are looked for within this
// wider radius instead (see useWiderAmenities for supermarkets and gyms, and
// Results.jsx for schools).
export const NEARBY_RADIUS_KM = 5;
const COUNT_RADIUS_KM = 1;

// Places with neither a name nor a brand are never shown; the next nearest
// is shown instead.
export const isNamed = (place) => Boolean(place.name);

// Which places to show as the nearest for one category ("schools"), given the 1 km `places` and the state of the wider
// search, `nearby`: { status: "loading" | "done" | "failed", widened, ...lists }.
//
// `radiusKm` is how far has actually been searched, for "No … within" messages.
// It is only 5 km once the wider search for this category has succeeded.
export function nearbyPlaces(places, nearby, category) {
  const widened = nearby?.widened?.[category];
  if (widened && nearby.status === "done") {
    return {
      places: (nearby[category] ?? []).filter(isNamed),
      searching: false,
      radiusKm: NEARBY_RADIUS_KM,
    };
  }
  return {
    places: (places ?? []).filter(isNamed),
    searching: Boolean(widened) && nearby.status === "loading",
    radiusKm: COUNT_RADIUS_KM,
  };
}
