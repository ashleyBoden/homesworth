import { useCallback, useEffect, useRef, useState } from "react";
import { fetchSpecialSchools } from "../api/OverpassAPI";
import { findNearestPlaces } from "../utils/distance";
import { isNamed } from "../utils/nearby";
import { isSchoolInList } from "../utils/schoolTypes";

// How far the special schools search goes, step by step. The 1 km schools are
// already loaded with the page; each step only runs when the one before found
// no special school for the age tab.
export const SPECIAL_RADII_KM = [5, 50, 200];
const BASE_RADIUS_KM = 1;

// The nearest special schools for one age tab, searching further out until
// some are found.
//
// - `schools`: the 1 km schools; `nearby`: the existing 5 km wider search,
//   reused for the 5 km step when it ran for schools.
// - `active`: false while Mainstream is selected, so nothing is fetched.
// - `slots`: how many schools the card shows. With fewer than that within
//   1 km the 5 km step runs too, as the next closest could be anywhere in it.
//
// Fetched results are kept per radius for the postcode, so changing tab or
// filter never repeats a request. Returns
// { status, places, radiusKm, searchingKm, retry }: status is "idle",
// "searching", "done" or "failed"; radiusKm is how far has been searched
// without finding any (searching, or none within 200 km) or how far the
// places come from (done). While searching, `searchingKm` is the step being
// searched (5 is the first search; 50 and 200 are the wider search) and
// `places` holds any found within 1 km already.
export default function useSpecialSchools({
  latitude,
  longitude,
  schools,
  nearby,
  active,
  type,
  slots,
}) {
  const key = `${latitude},${longitude}`;
  // { key, byRadius: { 5: { status: "done", places } | { status: "failed" } } }
  const [results, setResults] = useState({ key, byRadius: {} });
  const byRadius = results.key === key ? results.byRadius : {};

  const ladder = climb({ schools, nearby, byRadius, type, slots });
  const fetchKm =
    active && ladder.status === "searching" ? ladder.fetchKm : null;

  // Requests in flight, by "lat,lon:radius", so each runs once. The latest
  // coordinates, so a late answer for an earlier postcode is ignored.
  const inFlight = useRef(new Set());
  const latestKey = useRef(key);
  const mounted = useRef(false);

  useEffect(() => {
    latestKey.current = key;
  }, [key]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (fetchKm == null) return;
    const request = `${key}:${fetchKm}`;
    if (inFlight.current.has(request)) return;
    inFlight.current.add(request);

    const store = (entry) => {
      inFlight.current.delete(request);
      if (!mounted.current || latestKey.current !== key) return;
      setResults((prev) => ({
        key,
        byRadius: {
          ...(prev.key === key ? prev.byRadius : {}),
          [fetchKm]: entry,
        },
      }));
    };

    fetchSpecialSchools(latitude, longitude, fetchKm).then(
      (places) => store({ status: "done", places }),
      (err) => {
        console.error("Special schools search error: ", err);
        store({ status: "failed" });
      },
    );
  }, [fetchKm, key, latitude, longitude]);

  // Clears the failed step, so the search runs again from there.
  const failedKm = ladder.failedKm;
  const retry = useCallback(() => {
    setResults((prev) => {
      const next = { ...prev.byRadius };
      delete next[failedKm];
      return { key: prev.key, byRadius: next };
    });
  }, [failedKm]);

  if (!active) {
    return {
      status: "idle",
      places: [],
      radiusKm: null,
      searchingKm: null,
      retry,
    };
  }
  return {
    status: ladder.status,
    places: ladder.places,
    radiusKm: ladder.radiusKm,
    searchingKm: ladder.searchingKm ?? null,
    retry,
  };
}

// Where the search has got to for this tab, from what's been fetched so far.
// Pure, so every render works it out afresh.
function climb({ schools, nearby, byRadius, type, slots }) {
  const matching = (list) =>
    (list ?? []).filter(
      (s) => isNamed(s) && isSchoolInList(s, "special", type),
    );

  const within1km = matching(schools);
  if (within1km.length >= slots) {
    return done(within1km, slots, BASE_RADIUS_KM);
  }

  let searchedKm = BASE_RADIUS_KM;
  for (const radiusKm of SPECIAL_RADII_KM) {
    const step = stepResult(radiusKm, nearby, byRadius);

    if (step.status === "loading") {
      // Any within 1 km are the closest, so they show while it searches on.
      return {
        status: "searching",
        places: findNearestPlaces(within1km, slots),
        radiusKm: searchedKm,
        searchingKm: radiusKm,
        fetchKm: step.fetch ? radiusKm : null,
      };
    }
    if (step.status === "failed") {
      // Some within 1 km are still worth showing; otherwise say it failed.
      if (within1km.length) return done(within1km, slots, BASE_RADIUS_KM);
      return {
        status: "failed",
        places: [],
        radiusKm: searchedKm,
        failedKm: radiusKm,
      };
    }

    const found = matching(step.places);
    if (found.length) return done(found, slots, radiusKm);
    searchedKm = radiusKm;
  }

  return { status: "done", places: [], radiusKm: searchedKm };
}

function done(places, slots, radiusKm) {
  return { status: "done", places: findNearestPlaces(places, slots), radiusKm };
}

// One step's state: the existing 5 km search when it ran for schools and
// worked, else what this hook fetched. `fetch` says whether to request it.
function stepResult(radiusKm, nearby, byRadius) {
  if (radiusKm === 5 && nearby?.widened?.schools) {
    if (nearby.status === "loading") return { status: "loading", fetch: false };
    if (nearby.status === "done") {
      return { status: "done", places: nearby.schools ?? [] };
    }
    // It failed: fetch the 5 km special schools here instead.
  }
  return byRadius[radiusKm] ?? { status: "loading", fetch: true };
}
