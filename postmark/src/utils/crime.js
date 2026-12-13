export function processCrimeData(items) {
  if (!items || items.length === 0) return null;

  const total = items.length;

  const tally = {};
  items.forEach((item) => {
    const category = item.category;
    tally[category] = (tally[category] || 0) + 1;
  });
  const mostCommonCategory = Object.keys(tally).sort(
    (a, b) => tally[b] - tally[a],
  )[0];

  return {
    total,
    mostCommonCategory,
  };
}

// The fewest sampled months that still make a reliable summary.
export const MIN_CRIME_MONTHS = 3;

// Headline figures from the sampled months: the average monthly count
// (including anti-social behaviour) and the most common category across the
// months that loaded. A loaded month with no crimes counts as 0. Null when too
// few months loaded.
export function summariseCrimeMonths(months) {
  if (!months) return null;
  const loaded = months.filter(({ crimes }) => crimes != null);
  if (loaded.length < MIN_CRIME_MONTHS) return null;

  const all = loaded.flatMap(({ crimes }) => crimes);
  return {
    average: all.length / loaded.length,
    empty: all.length === 0,
    mostCommonCategory: processCrimeData(all)?.mostCommonCategory ?? null,
    sampled: months.length,
    missing: months.length - loaded.length,
  };
}

// Monthly totals for the trend chart; a month that couldn't be loaded is null
// so the line shows a gap there. Anti-social behaviour is left out so the line
// is comparable with the ONS recorded-crime average (which excludes it).
export function crimeTrend(months) {
  return (months ?? []).map(({ month, crimes }) => ({
    month,
    total:
      crimes == null
        ? null
        : crimes.filter((c) => c.category !== "anti-social-behaviour").length,
  }));
}
