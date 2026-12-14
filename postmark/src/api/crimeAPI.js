import { crimeUnpublishedForces } from "../constants/dataCoverage";
import { latestMonthLooksUnpublished } from "../utils/crime";

const POLICE_API = "https://data.police.uk/api";
// One month per quarter, counting back from the latest published month.
const SAMPLE_OFFSETS = [9, 6, 3, 0];
// The Police API rate-limits bursts. A rate-limited request is retried once
// after a wait; if it fails again that month is treated as missing. Its 429
// responses carry no CORS header, so in the browser they surface as a network
// error rather than a status: both are retried.
const RETRY_DELAY_MS = 1000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson(url, message, retried = false) {
  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    if (retried) throw err;
  }
  if ((!res || res.status === 429) && !retried) {
    await wait(RETRY_DELAY_MS);
    return fetchJson(url, message, true);
  }
  if (!res.ok) throw new Error(message);
  return res.json();
}

// "2026-09" → ["2025-12", "2026-03", "2026-06", "2026-09"]; with `shift` 1,
// the same window a month earlier: ["2025-11", "2026-02", "2026-05", "2026-08"].
function sampleMonths(latest, shift = 0) {
  const [year, month] = latest.split("-").map(Number);
  return SAMPLE_OFFSETS.map((offset) => {
    const date = new Date(year, month - 1 - offset - shift);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
}

// Results are kept for the session, so React running an effect twice in
// development, going back to a page, or searching the same postcode again
// reuses them instead of requesting the months a second time. A call that
// fails, or comes back with a month missing, is only shared while it's in
// flight, so a later search can fill the gap.
const cache = new Map();
let lastUpdated = null;

function getLatestMonth() {
  if (!lastUpdated) {
    lastUpdated = fetchJson(
      `${POLICE_API}/crime-last-updated`,
      "Failed to retrieve crime data. Please try again.",
    ).then(({ date }) => date.slice(0, 7));
    lastUpdated.catch(() => {
      lastUpdated = null;
    });
  }
  return lastUpdated;
}

// Street-level crimes around a point for 4 months sampled one per quarter over
// the last year, oldest first, as `months: [{ month: "2026-09", crimes: [...] }]`.
// A month that couldn't be loaded has `crimes: null`. If the latest month looks
// unpublished for this area, the window is moved back a month and
// `unpublishedMonth` names the month left out; otherwise it's null.
export function getCrimeMonths(latitude, longitude) {
  const key = `${latitude},${longitude}`;
  if (!cache.has(key)) {
    const promise = fetchCrimeMonths(latitude, longitude);
    cache.set(key, promise);
    promise.then(
      ({ months }) => {
        if (months.some(({ crimes }) => crimes == null)) cache.delete(key);
      },
      () => cache.delete(key),
    );
  }
  return cache.get(key);
}

async function fetchCrimeMonths(latitude, longitude) {
  const latest = await getLatestMonth();
  const months = await fetchMonths(latitude, longitude, sampleMonths(latest));
  if (!latestMonthLooksUnpublished(months)) {
    return { months, unpublishedMonth: null };
  }

  // Shifted once only. Months already loaded are reused, so only those that
  // change are requested (with quarterly sampling, that's all of them).
  const loaded = new Map(
    months
      .filter(({ crimes }) => crimes != null)
      .map(({ month, crimes }) => [month, crimes]),
  );
  const shifted = sampleMonths(latest, 1);
  const fetched = await fetchMonths(
    latitude,
    longitude,
    shifted.filter((month) => !loaded.has(month)),
  );
  fetched.forEach(({ month, crimes }) => loaded.set(month, crimes));
  return {
    months: shifted.map((month) => ({
      month,
      crimes: loaded.get(month) ?? null,
    })),
    unpublishedMonth: latest,
  };
}

async function fetchMonths(latitude, longitude, months) {
  const results = await Promise.allSettled(
    months.map((month) =>
      fetchJson(
        `${POLICE_API}/crimes-street/all-crime?lat=${latitude}&lng=${longitude}&date=${month}`,
        `Failed to retrieve crime data for ${month}.`,
      ),
    ),
  );
  return months.map((month, i) => ({
    month,
    crimes: results[i].status === "fulfilled" ? results[i].value : null,
  }));
}

// The force from `crimeUnpublishedForces` covering a postcode (a postcodes.io
// `result`), or null. postcodes.io gives the police force area code, so this
// usually needs no request; without it, Police UK is asked once. If that fails
// the postcode is treated as covered.
export async function findUnpublishedForce({ codes, latitude, longitude }) {
  if (codes?.pfa) {
    return (
      crimeUnpublishedForces.find(({ pfaCode }) => pfaCode === codes.pfa) ??
      null
    );
  }
  try {
    const { force } = await fetchJson(
      `${POLICE_API}/locate-neighbourhood?q=${latitude},${longitude}`,
      "Failed to locate the police force.",
    );
    return (
      crimeUnpublishedForces.find(({ policeUkId }) => policeUkId === force) ??
      null
    );
  } catch {
    return null;
  }
}
