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

// Price trend chart: sales a type needs in a year before that year is plotted,
// and plotted years a type needs before it is shown at all.
const MIN_SALES_PER_POINT = 5;
const MIN_PLOTTED_YEARS = 3;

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

// Compact prices: under £1m as "£95k", £1m and over with one decimal,
// "£2.4m" (docs/design/mobile/MOBILE.md → Formatting rules). Rounded to the
// nearest thousand first, so £999,600 is "£1.0m", not "£1000k".
export function formatPriceShort(price) {
  if (price === 0) return "£0";
  const thousands = Math.round(price / 1000);
  if (thousands >= 1000) {
    return `£${(thousands / 1000).toFixed(1)}m`;
  }
  return `£${thousands}k`;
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
  // { year: "2024", Detached: 250000, Terraced: 140000, ...,
  //   counts: { Detached: 7, Terraced: 12, ... } }
  // A median from a handful of sales swings wildly, so a year with too few
  // sales of a type is left as a gap.
  const typeTrend = years.map((year, index) => {
    const row = { year: year.toString(), counts: {} };
    for (const type of Object.values(PROPERTY_TYPES)) {
      const prices = (itemsByYear[index] ?? [])
        .filter((item) => propertyType(item) === type)
        .map((item) => item.pricePaid);
      row[type] =
        prices.length >= MIN_SALES_PER_POINT ? median(prices) : null;
      row.counts[type] = prices.length;
    }
    return row;
  });
  // Types with too few plotted years don't show a trend, so leave them out.
  const trendTypes = Object.values(PROPERTY_TYPES).filter(
    (type) =>
      typeTrend.filter((row) => row[type] != null).length >= MIN_PLOTTED_YEARS,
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
