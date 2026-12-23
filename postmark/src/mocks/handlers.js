// The fake APIs used in every test. Each handler looks up the fixture for the
// postcode (or its coordinates) in the request, so searching a postcode with a
// fixture folder gets that postcode's data. Anything else gets the "nothing
// here" answer the real API would give.
//
// To change what an API returns for one test, add a handler with
// `server.use(...)` (or a scenario in scenarios.js); it's removed after the test.
import { http, HttpResponse } from "msw";
import { OVERPASS_SERVERS } from "../constants/overpassServers";
import { straightLineDistance } from "../utils/distance";
import {
  crimeLastUpdated,
  fixturesByPostcode,
  invalidPostcode,
  overpass,
  overpassSpecial,
} from "./fixtures";

export const POSTCODES_IO = "https://api.postcodes.io";
export const LAND_REGISTRY =
  "https://landregistry.data.gov.uk/data/ppi/transaction-record.json";
export const POLICE_UK = "https://data.police.uk/api";

// "le29tb" or "LE2 9TB" → the fixtures for "LE2 9TB", or undefined.
function fixturesForPostcode(text) {
  const compact = text.toUpperCase().replace(/\s+/g, "");
  const postcode = `${compact.slice(0, -3)} ${compact.slice(-3)}`;
  return fixturesByPostcode[postcode];
}

// The fixtures for the postcode at these coordinates, or undefined.
function fixturesAt(lat, lng) {
  return Object.values(fixturesByPostcode).find(({ "postcodes-io": p }) => {
    return (
      p?.result?.latitude === Number(lat) &&
      p?.result?.longitude === Number(lng)
    );
  });
}

// Land Registry sales for an area ("locality=GLEN PARVA") from any fixture.
function salesFor(area) {
  for (const fixtures of Object.values(fixturesByPostcode)) {
    const sales = fixtures["land-registry"]?.sales?.[area];
    if (sales) return sales;
  }
  return [];
}

const noLandRegistryItems = { result: { items: [] } };

// The school search in an Overpass query: its radius in km and centre, or
// null when the query doesn't ask for schools. Matches both
// nwr["amenity"="school"](around:1000, lat, lon) and the special schools
// query, which has a `school:type` filter before the radius.
const SCHOOL_SEARCH =
  /\["amenity"="school"\].*?\(around:\s*(\d+),\s*([-\d.]+),\s*([-\d.]+)\)/;

export function schoolSearchIn(query) {
  const match = query.match(SCHOOL_SEARCH);
  if (!match) return null;
  const [, metres, lat, lon] = match;
  return { radiusKm: Number(metres) / 1000, lat: Number(lat), lon: Number(lon) };
}

// Whether a query is the special schools search (fetchSpecialSchools).
export const isSpecialSchoolsQuery = (query) => query.includes("school:type");

// The special schools fixture's elements within the query's school search.
export function specialSchoolsWithin(query, elements = overpassSpecial.elements) {
  const search = schoolSearchIn(query);
  if (!search) return [];
  return elements.filter((el) => {
    const { lat, lon } = el.center ?? el;
    return (
      straightLineDistance(search.lat, search.lon, lat, lon) <= search.radiusKm
    );
  });
}

// The query text an Overpass request was sent with.
export async function overpassQueryOf(request) {
  return new URLSearchParams(await request.text()).get("data") ?? "";
}

export const handlers = [
  // postcodes.io: postcode lookup. Unknown postcodes get the real 404 body.
  http.get(`${POSTCODES_IO}/postcodes/:postcode`, ({ params }) => {
    const found = fixturesForPostcode(params.postcode)?.["postcodes-io"];
    return found
      ? HttpResponse.json(found)
      : HttpResponse.json(invalidPostcode, { status: 404 });
  }),

  // postcodes.io: search bar suggestions, from the postcodes with fixtures.
  http.get(`${POSTCODES_IO}/postcodes/:query/autocomplete`, ({ params }) => {
    const query = params.query.toUpperCase().replace(/\s+/g, "");
    const matches = Object.keys(fixturesByPostcode).filter((postcode) =>
      postcode.replace(" ", "").startsWith(query),
    );
    return HttpResponse.json({
      status: 200,
      result: matches.length ? matches : null,
    });
  }),

  // Land Registry: one URL, two kinds of request (see src/api/landRegistry.js).
  http.get(LAND_REGISTRY, ({ request }) => {
    const query = new URL(request.url).searchParams;

    // 1. The postcode's address, to find its locality and district.
    const postcode = query.get("propertyAddress.postcode");
    if (postcode) {
      const found = fixturesForPostcode(postcode)?.["land-registry"];
      return HttpResponse.json(found?.addressLookup ?? noLandRegistryItems);
    }

    // 2. Sales in one area for one year.
    const field = query.has("propertyAddress.locality") ? "locality" : "district";
    const area = query.get(`propertyAddress.${field}`).toUpperCase();
    const year = query.get("min-transactionDate").slice(0, 4);
    const items = salesFor(`${field}=${area}`).filter((sale) =>
      sale.transactionDate.endsWith(year),
    );
    return HttpResponse.json({ result: { items } });
  }),

  // Police UK: the latest published month.
  http.get(`${POLICE_UK}/crime-last-updated`, () =>
    HttpResponse.json(crimeLastUpdated),
  ),

  // Police UK: street-level crimes around a point for one month.
  http.get(`${POLICE_UK}/crimes-street/all-crime`, ({ request }) => {
    const query = new URL(request.url).searchParams;
    const found = fixturesAt(query.get("lat"), query.get("lng"))?.["police-uk"];
    return HttpResponse.json(found?.crimes?.[query.get("date")] ?? []);
  }),

  // Police UK: which force covers a point. Only asked when postcodes.io gives
  // no police force area code (see findUnpublishedForce).
  http.get(`${POLICE_UK}/locate-neighbourhood`, ({ request }) => {
    const [lat, lng] = new URL(request.url).searchParams.get("q").split(",");
    const found = fixturesAt(lat, lng)?.["locate-neighbourhood"];
    return found
      ? HttpResponse.json(found)
      : new HttpResponse(null, { status: 404 });
  }),

  // Overpass: the NextGIS proxy (/api/nextgisapi) and the public fallbacks.
  // Every search gets the same places, plus the special schools within its
  // school search radius (overpass-special.json). The special schools search
  // gets only those.
  ...OVERPASS_SERVERS.map((server) =>
    http.post(server, async ({ request }) => {
      const query = await overpassQueryOf(request);
      const special = specialSchoolsWithin(query);
      return HttpResponse.json({
        ...overpass,
        elements: isSpecialSchoolsQuery(query)
          ? special
          : [...overpass.elements, ...special],
      });
    }),
  ),
];
