import { CITY_CENTRES } from "../constants/cities";
import { AIRPORTS } from "../constants/airports";

export function straightLineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function compareDistances(a, b) {
  return a.distance - b.distance;
}

export function findNearestCities(lat, lng, n = 3) {
  const withDistances = Object.entries(CITY_CENTRES).map(([name, coords]) => ({
    name,
    distance: straightLineDistance(lat, lng, coords.lat, coords.lng),
  }));

  return withDistances.sort(compareDistances).slice(0, n);
}

export function findNearestAirport(lat, lng) {
  return AIRPORTS.map((airport) => ({
    name: airport.name,
    distance: straightLineDistance(lat, lng, airport.lat, airport.lng),
  })).sort(compareDistances)[0];
}

// The `n` closest places, nearest first.
export function findNearestPlaces(places, n = 2) {
  return places ? [...places].sort(compareDistances).slice(0, n) : [];
}

// "500 m" or "1.2 km", for the mobile rows.
export function shortDistance(distance) {
  return convertKmToMetres(distance, true).replace(/ metres$/, " m");
}

export function convertKmToMetres(distance, includeText) {
  const roundedDistance = Math.round((distance * 1000) / 100) * 100;

  if (roundedDistance < 1000 && !includeText) {
    return `${roundedDistance}`;
  } else if (roundedDistance < 1000 && includeText) {
    return `${roundedDistance} metres`;
  }

  // One decimal place from 1 km up, so nearby places can be told apart.
  const km = (Math.round(Number.parseFloat(distance) * 10) / 10).toFixed(1);
  return includeText ? `${km} km` : km;
}
