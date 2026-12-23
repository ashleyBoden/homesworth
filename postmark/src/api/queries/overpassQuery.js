export function overpassQuery(latitude, longitude) {
  const query = `
    [out:json][timeout:25];
    nwr["shop"="supermarket"](around:1000, ${latitude}, ${longitude})->.supermarkets;

    (
        nwr["leisure"="fitness_centre"](around:1000, ${latitude}, ${longitude});
        nwr["leisure"="sports_centre"](around:1000, ${latitude}, ${longitude});
    )->.gyms;

    (
        nwr["amenity"="school"](around:1000, ${latitude}, ${longitude});
        nwr["amenity"="kindergarten"](around:1000, ${latitude}, ${longitude});
    )->.schools;

    (
        nwr["railway"="station"](around:3000,${latitude},${longitude});
        nwr["railway"="halt"](around:3000,${latitude},${longitude});
        nwr["railway"="tram_stop"](around:3000,${latitude},${longitude});
    )->.transport;

    nwr["highway"="bus_stop"](around:1000, ${latitude}, ${longitude})->.busStops;

    .supermarkets out tags center;
    .gyms out tags center;
    .schools out tags center;
    .transport out tags center;
    .busStops out tags center;
    `;

  return query;
}

// The same filters as `overpassQuery`, for the categories that can be widened.
const NEARBY_FILTERS = {
  supermarkets: ['["shop"="supermarket"]'],
  gyms: ['["leisure"="fitness_centre"]', '["leisure"="sports_centre"]'],
  schools: ['["amenity"="school"]', '["amenity"="kindergarten"]'],
};

// A wider search for only the categories in `needs` ({ supermarkets, gyms,
// schools } → boolean), used to find the nearest places when there are too few
// within 1 km. Always one query, however many categories it covers.
export function nearbyQuery(latitude, longitude, needs, radiusMetres) {
  const statements = Object.keys(NEARBY_FILTERS)
    .filter((category) => needs[category])
    .flatMap((category) => NEARBY_FILTERS[category])
    .map(
      (filter) =>
        `nwr${filter}(around:${radiusMetres}, ${latitude}, ${longitude});`,
    );

  return `
    [out:json][timeout:25];
    (
        ${statements.join("\n        ")}
    );
    out tags center;
    `;
}

// Special schools only, within `radiusMetres`. `school:type` is usually a
// list ("academy;special"), so "special" is matched as one item in it.
export function specialSchoolsQuery(latitude, longitude, radiusMetres) {
  return `
    [out:json][timeout:25];
    nwr["amenity"="school"]["school:type"~"(^|;) *special *(;|$)"](around:${radiusMetres}, ${latitude}, ${longitude});
    out center tags;
    `;
}
