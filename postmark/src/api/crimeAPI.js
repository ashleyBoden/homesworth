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

// "2026-09" → ["2025-12", "2026-03", "2026-06", "2026-09"]
function sampleMonths(latest) {
  const [year, month] = latest.split("-").map(Number);
  return SAMPLE_OFFSETS.map((offset) => {
    const date = new Date(year, month - 1 - offset);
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
// the last year, oldest first: [{ month: "2026-09", crimes: [...] }]. A month
// that couldn't be loaded has `crimes: null`.
export function getCrimeMonths(latitude, longitude) {
  const key = `${latitude},${longitude}`;
  if (!cache.has(key)) {
    const promise = fetchCrimeMonths(latitude, longitude);
    cache.set(key, promise);
    promise.then(
      (months) => {
        if (months.some(({ crimes }) => crimes == null)) cache.delete(key);
      },
      () => cache.delete(key),
    );
  }
  return cache.get(key);
}

async function fetchCrimeMonths(latitude, longitude) {
  const months = sampleMonths(await getLatestMonth());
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
