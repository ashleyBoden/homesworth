import { straightLineDistance } from "../utils/distance";
import {
  isSchoolInList,
  isSpecialSchool,
  parseAge,
  schoolTypes,
} from "../utils/schoolTypes";
import overpassSample from "../mockData/sampleOverpass.json";
import {
  nearbyQuery,
  overpassQuery,
  specialSchoolsQuery,
} from "./queries/overpassQuery";
import { OVERPASS_SERVERS } from "../constants/overpassServers";
import { CATEGORIES } from "../constants/criteria";
import { NEARBY_RADIUS_KM, isNamed } from "../utils/nearby";
const inDev = import.meta.env.DEV;

const SCHOOL_TYPE_IDS = CATEGORIES.find((c) => c.id === "schools").types.map(
  (t) => t.id,
);

// The cards show the closest and second closest, so a list with fewer than
// this many places within 1 km is searched again more widely.
const PLACES_SHOWN = 2;

// The wider search runs in the background, so a slow server is given up on
// sooner than for the main search.
const NEARBY_TIMEOUT_MS = 10000;

async function fetchFromOverpass(query, timeoutMs = 25000) {
  for (const server of OVERPASS_SERVERS) {
    try {
      const res = await fetch(server, {
        method: "POST",
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        throw new Error(`Server ${server} failed: trying fallback server...`);
      }

      const json = await res.json();
      // Overpass can time out or run out of memory and still answer 200, with
      // whatever it had found so far (often nothing) and the error in
      // `remark`. That's a failure, not an empty result.
      if (/runtime error/i.test(json.remark ?? "")) {
        throw new Error(json.remark);
      }

      if (inDev) console.log(`Server used: ${server}`);

      return json;
    } catch (err) {
      console.error(`${err.message} - ${server}`);
    }
  }

  throw new Error("All Overpass servers failed. Please wait and retry...");
}

// Major UK supermarket chains, matched anywhere in the name (e.g. "Tesco
// Express", "Sainsbury's Local", "The Co-operative Food", "M&S Simply Food").
const MAJOR_CHAINS =
  /\b(tesco|sainsbury(['’]?s)?|asda|morrisons|aldi|lidl|co-?op(erative)?|waitrose|m\s*&\s*s|marks\s*(&|and)\s*spencer|iceland)\b/i;

// Small independents are often tagged as supermarkets in OpenStreetMap. Only
// count shops that are branded or whose name is a major chain. This applies
// to counts and scoring as well as the closest places shown.
const isSupermarket = (el) =>
  el.tags.shop === "supermarket" &&
  Boolean(
    el.tags.brand ||
      el.tags["brand:wikidata"] ||
      MAJOR_CHAINS.test(el.tags.name ?? ""),
  );
const isGym = (el) =>
  ["fitness_centre", "sports_centre"].includes(el.tags.leisure);
const isSchool = (el) => ["school", "kindergarten"].includes(el.tags.amenity);

// The name to show, falling back to the brand. Places with neither are kept
// for counts and scoring but are never shown (see `nearbyPlaces`).
const brandedName = (el) => ({ name: el.tags.name ?? el.tags.brand ?? "" });
const schoolDetails = (el) => ({
  name: el.tags.name ?? el.tags.brand ?? el.tags["addr:housename"] ?? "",
  types: schoolTypes(el.tags),
  special: isSpecialSchool(el.tags),
  minAge: parseAge(el.tags.min_age),
  maxAge: parseAge(el.tags.max_age),
});

// The places in `elements` that match, with their distance from the postcode.
function placesFrom(elements, latitude, longitude, matches, details) {
  return elements.filter(matches).map((el) => {
    const lat = el.lat ?? el.center.lat;
    const lon = el.lon ?? el.center.lon;
    return {
      ...details(el),
      lat,
      lon,
      distance: straightLineDistance(latitude, longitude, lat, lon),
    };
  });
}

export async function OverpassAPI(latitude, longitude) {
  /*
  const overpassJson = await fetchFromOverpass(
    overpassQuery(latitude, longitude),
  );
  */
  const overpassJson = !inDev
    ? await fetchFromOverpass(overpassQuery(latitude, longitude))
    : overpassSample;

  const places = (matches, details) =>
    placesFrom(overpassJson.elements, latitude, longitude, matches, details);

  const supermarketData = places(isSupermarket, brandedName);
  const gymData = places(isGym, brandedName);
  const schoolData = places(isSchool, schoolDetails);

  const trainData = places(
    (el) => ["station", "halt"].includes(el.tags.railway),
    (el) => ({ name: el.tags.name ?? "", type: el.tags.railway }),
  );

  const tramData = places(
    (el) => el.tags.railway === "tram_stop",
    (el) => ({ name: el.tags.name ?? "" }),
  );

  const busData = places(
    (el) => el.tags.highway === "bus_stop",
    (el) => ({ name: el.tags.name ?? "" }),
  );

  // Which categories need the wider search for their nearest places. Only
  // places with a name can be shown, so only those count here. Schools count
  // mainstream ones only: special schools have their own wider search
  // (`fetchSpecialSchools`). Skipped in development, where the data is a
  // fixed sample.
  const fewNamed = (list) => list.filter(isNamed).length < PLACES_SHOWN;
  const needsWidening = {
    supermarkets: !inDev && fewNamed(supermarketData),
    gyms: !inDev && fewNamed(gymData),
    schools:
      !inDev &&
      SCHOOL_TYPE_IDS.some((type) =>
        fewNamed(
          schoolData.filter((s) => isSchoolInList(s, "mainstream", type)),
        ),
      ),
  };

  return {
    supermarketData,
    gymData,
    schoolData,
    trainData,
    tramData,
    busData,
    needsWidening,
  };
}

// Searches up to 5 km for the categories in `needs`, to find the nearest
// places. Returns a list for each requested category only; these are for
// showing the nearest places, never for counts or scoring.
export async function OverpassNearbyAPI(latitude, longitude, needs) {
  const overpassJson = await fetchFromOverpass(
    nearbyQuery(latitude, longitude, needs, NEARBY_RADIUS_KM * 1000),
    NEARBY_TIMEOUT_MS,
  );

  const places = (matches, details) =>
    placesFrom(overpassJson.elements, latitude, longitude, matches, details);

  return {
    ...(needs.supermarkets && {
      supermarkets: places(isSupermarket, brandedName),
    }),
    ...(needs.gyms && { gyms: places(isGym, brandedName) }),
    ...(needs.schools && { schools: places(isSchool, schoolDetails) }),
  };
}

// Special schools within `radiusKm`, with their distance from the postcode.
// Only fetches: what to search and when is up to the caller
// (useSpecialSchools), so a cache can sit in front of this later.
export async function fetchSpecialSchools(latitude, longitude, radiusKm) {
  const overpassJson = await fetchFromOverpass(
    specialSchoolsQuery(latitude, longitude, radiusKm * 1000),
    NEARBY_TIMEOUT_MS,
  );
  return placesFrom(
    overpassJson.elements,
    latitude,
    longitude,
    (el) => isSchool(el) && isSpecialSchool(el.tags),
    schoolDetails,
  );
}
