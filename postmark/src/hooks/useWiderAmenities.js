import { useCallback, useEffect, useState } from "react";
import { OverpassNearbyAPI } from "../api/OverpassAPI";
import { isNamed } from "../utils/nearby";

// The amenity types, and where each one's 1 km places are in the Overpass data.
const PLACES_WITHIN_1KM = {
  supermarkets: "supermarketData",
  gyms: "gymData",
};
const TYPES = Object.keys(PLACES_WITHIN_1KM);

// Searches up to 5 km for the amenity types with fewer than `minPlaces` places
// to show within 1 km. However many types that is, it's one request.
//
// `overpass` is the 1 km data, or null while it's loading or when it failed:
// only a search that worked can be widened. Its results are for showing the
// nearest places only, never for the counts or the score.
//
// Returns { supermarkets, gyms, retry }. Each type is { status, places }:
// - "idle": enough within 1 km, so nothing was searched
// - "searching"
// - "done": `places` are those within 5 km, which may be none
// - "failed": `retry` runs the search again for every type still missing
export default function useWiderAmenities({
  overpass,
  latitude,
  longitude,
  minPlaces,
}) {
  // `lists` holds the 5 km places by type. `failed` is the search that failed,
  // as its types ("supermarkets,gyms"). Both only count for the 1 km data they
  // were fetched for, so nothing carries over to another postcode.
  const [results, setResults] = useState({ for: null, lists: {}, failed: null });
  const { lists, failed } =
    results.for === overpass ? results : { lists: {}, failed: null };

  const missing = !overpass
    ? []
    : TYPES.filter((type) => {
        const places = overpass[PLACES_WITHIN_1KM[type]] ?? [];
        return !lists[type] && places.filter(isNamed).length < minPlaces;
      });
  const search = missing.join(",");
  const hasFailed = search !== "" && failed === search;
  // Empty when there's nothing to fetch. Retrying clears the failure, which
  // sets this again and so reruns the effect.
  const toFetch = hasFailed ? "" : search;

  useEffect(() => {
    if (!toFetch) return;
    const needs = Object.fromEntries(
      toFetch.split(",").map((type) => [type, true]),
    );
    let ignore = false;
    const store = (update) => {
      if (ignore) return;
      setResults((prev) => ({
        for: overpass,
        lists: {
          ...(prev.for === overpass ? prev.lists : {}),
          ...update.lists,
        },
        failed: update.failed ?? null,
      }));
    };

    OverpassNearbyAPI(latitude, longitude, needs).then(
      (found) => store({ lists: found }),
      (err) => {
        console.error("Wider amenities search error: ", err);
        store({ failed: toFetch });
      },
    );
    return () => {
      ignore = true;
    };
  }, [toFetch, overpass, latitude, longitude]);

  const retry = useCallback(
    () => setResults((prev) => ({ ...prev, failed: null })),
    [],
  );

  const stateOf = (type) => {
    if (lists[type]) return { status: "done", places: lists[type] };
    if (!missing.includes(type)) return { status: "idle", places: [] };
    return { status: hasFailed ? "failed" : "searching", places: [] };
  };

  return {
    supermarkets: stateOf("supermarkets"),
    gyms: stateOf("gyms"),
    retry,
  };
}
