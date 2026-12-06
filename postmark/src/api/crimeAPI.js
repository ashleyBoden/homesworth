const POLICE_API = "https://data.police.uk/api";
const TREND_MONTHS = 12;
// The Police API rate-limits bursts, so months are fetched a few at a time and
// a rate-limited request is retried after a wait. Its 429 responses carry no
// CORS header, so in the browser they surface as a network error rather than
// a status: both are retried.
const CONCURRENCY = 3;
const RETRY_DELAYS_MS = [1000, 2500];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJson(url, message, attempt = 0) {
  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    if (attempt >= RETRY_DELAYS_MS.length) throw err;
  }
  if ((!res || res.status === 429) && attempt < RETRY_DELAYS_MS.length) {
    await wait(RETRY_DELAYS_MS[attempt]);
    return fetchJson(url, message, attempt + 1);
  }
  if (!res.ok) throw new Error(message);
  return res.json();
}

// "2026-09" → ["2025-10", …, "2026-09"]
function previousMonths(latest, count) {
  const [year, month] = latest.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(year, month - 1 - (count - 1 - i));
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
}

// Runs `task` over `items` with at most `limit` in flight, in order. Returns
// Promise.allSettled-style results.
async function settleWithLimit(items, limit, task) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { status: "fulfilled", value: await task(items[i]) };
      } catch (reason) {
        results[i] = { status: "rejected", reason };
      }
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

// A second call for the same point while one is running (e.g. React running an
// effect twice in development) shares the first one's requests instead of
// doubling the burst.
const inFlight = new Map();

// Street-level crimes around a point for each of the last 12 published months,
// oldest first: [{ month: "2026-09", crimes: [...] }]. Older months that fail
// are left out; if the latest month fails the whole call fails.
export function getCrimeMonths(latitude, longitude) {
  const key = `${latitude},${longitude}`;
  if (!inFlight.has(key)) {
    inFlight.set(
      key,
      fetchCrimeMonths(latitude, longitude).finally(() => inFlight.delete(key)),
    );
  }
  return inFlight.get(key);
}

async function fetchCrimeMonths(latitude, longitude) {
  const { date } = await fetchJson(
    `${POLICE_API}/crime-last-updated`,
    "Failed to retrieve crime data. Please try again.",
  );
  const months = previousMonths(date.slice(0, 7), TREND_MONTHS);

  // Newest first, so the month the headline figures come from goes first.
  const newestFirst = [...months].reverse();
  const results = await settleWithLimit(newestFirst, CONCURRENCY, (month) =>
    fetchJson(
      `${POLICE_API}/crimes-street/all-crime?lat=${latitude}&lng=${longitude}&date=${month}`,
      `Failed to retrieve crime data for ${month}.`,
    ),
  );

  if (results[0].status === "rejected") throw results[0].reason;

  return newestFirst
    .map((month, i) => ({ month, result: results[i] }))
    .filter(({ result }) => result.status === "fulfilled")
    .map(({ month, result }) => ({ month, crimes: result.value }))
    .reverse();
}
