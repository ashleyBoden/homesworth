import { medianHousePrice } from "../constants/medianHousePrice";
import { LAND_REGISTRY_PAGE_SIZE } from "../api/landRegistry";

// Land Registry property types (the last part of `propertyType._about`) and
// the names the page shows for them.
export const PROPERTY_TYPES = {
  detached: "Detached",
  "semi-detached": "Semi-detached",
  terraced: "Terraced",
  "flat-maisonette": "Flat",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function median(values) {
  if (!values || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function processYearData(items) {
  return median(items?.map((item) => item.pricePaid));
}

export function getLast5Years() {
  const currentYear = new Date().getFullYear();
  return [
    currentYear - 4,
    currentYear - 3,
    currentYear - 2,
    currentYear - 1,
    currentYear,
  ];
}

function propertyType(item) {
  const slug = item.propertyType?._about?.split("/").pop();
  return PROPERTY_TYPES[slug] ?? "Other";
}

// transactionDate looks like "Mon, 30 Jun 2025". Parsed by hand because
// browsers don't all accept that format in `new Date()`.
function transactionDate(item) {
  const [, day, month, year] = (item.transactionDate ?? "").split(" ");
  const monthIndex = MONTHS.indexOf(month);
  if (monthIndex === -1) return null;
  return new Date(Number(year), monthIndex, Number(day));
}

function getMostCommonType(items) {
  if (!items || items.length === 0) return null;

  const tally = {};
  items.forEach((item) => {
    const type = propertyType(item);
    tally[type] = (tally[type] || 0) + 1;
  });

  return Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0];
}

export function formatPrice(price) {
  return `£${price.toLocaleString("en-GB")}`;
}

// £95k, £1.2m
export function formatPriceShort(price) {
  if (price >= 1000000) {
    return `£${Number((price / 1000000).toFixed(1))}m`;
  }
  return `£${Math.round(price / 1000)}k`;
}

export function housePriceData(housingData) {
  const years = getLast5Years();
  const itemsByYear = housingData
    ? housingData.map((yearData) => yearData.result.items ?? [])
    : [];

  const priceByYear = itemsByYear.map(processYearData);

  const currentPrice = priceByYear.findLast((price) => price !== null);

  const previousPrice = priceByYear
    .slice(0, -1)
    .findLast((price) => price !== null);

  const priceChange =
    currentPrice && previousPrice
      ? (((currentPrice - previousPrice) / previousPrice) * 100).toFixed(1)
      : null;

  const firstPrice = priceByYear.find((price) => price !== null);
  const fiveYearChange =
    currentPrice && firstPrice && firstPrice !== currentPrice
      ? Math.round(((currentPrice - firstPrice) / firstPrice) * 100)
      : null;

  const vsUKAverage = currentPrice ? currentPrice - medianHousePrice : null;

  const vsUKAverageFormatted =
    vsUKAverage === null
      ? null
      : vsUKAverage >= 0
        ? `+£${vsUKAverage.toLocaleString("en-GB")}`
        : `−£${Math.abs(vsUKAverage).toLocaleString("en-GB")}`;

  const allTransactions = itemsByYear.flat().map((item) => ({
    price: item.pricePaid,
    type: propertyType(item),
    date: transactionDate(item),
  }));

  const mostCommonType = getMostCommonType(itemsByYear.flat());

  const recentSales = allTransactions
    .filter((sale) => sale.date)
    .sort((a, b) => b.date - a.date)
    .slice(0, 4)
    .map((sale) => ({
      ...sale,
      month: `${MONTHS[sale.date.getMonth()]} ${sale.date.getFullYear()}`,
    }));

  // Median price per property type per year, as chart rows:
  // { year: "2024", Detached: 250000, Terraced: 140000, ... }
  const typeTrend = years.map((year, index) => {
    const row = { year: year.toString() };
    for (const type of Object.values(PROPERTY_TYPES)) {
      row[type] = median(
        (itemsByYear[index] ?? [])
          .filter((item) => propertyType(item) === type)
          .map((item) => item.pricePaid),
      );
    }
    return row;
  });
  const trendTypes = Object.values(PROPERTY_TYPES).filter((type) =>
    typeTrend.some((row) => row[type] != null),
  );

  // Sales in the 12 months up to today. Each yearly request is capped at the
  // page size, so if a year in that window hit the cap the count is a minimum.
  const yearAgo = new Date();
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const pastYearSales = allTransactions.filter(
    (sale) => sale.date && sale.date >= yearAgo,
  );
  const salesCapped = itemsByYear
    .slice(-2)
    .some((items) => items.length >= LAND_REGISTRY_PAGE_SIZE);
  const pastYearPrices = pastYearSales.map((sale) => sale.price);
  const priceRange = pastYearPrices.length
    ? {
        min: Math.min(...pastYearPrices),
        max: Math.max(...pastYearPrices),
      }
    : null;

  return {
    priceByYear,
    currentPrice,
    priceChange,
    fiveYearChange,
    vsUKAverage,
    vsUKAverageFormatted,
    mostCommonType,
    recentSales,
    typeTrend,
    trendTypes,
    salesPastYear: pastYearSales.length,
    salesCapped,
    priceRange,
  };
}
