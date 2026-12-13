import { devLog } from "../utils/miscFunctions";
import { MIN_SALES_FOR_TREND } from "../constants/landRegistry";

// The most transactions the API returns per request (it ignores anything higher).
export const LAND_REGISTRY_PAGE_SIZE = 200;

// Category A only: standard sales at market value. Category B (repossessions,
// buy-to-lets bought by companies, transfers, etc.) can be half of an area's
// records and pulls prices far from what a normal buyer pays. The API won't
// filter on the category URI, but it does filter on its label.
const STANDARD_SALES_ONLY = `transactionCategory.label=${encodeURIComponent(
  "Standard price paid transaction",
)}`;

async function fetchLandRegistryData(field, value, years) {
  const landRegistryRes = await Promise.all(
    years.map((year) =>
      fetch(
        `https://landregistry.data.gov.uk/data/ppi/transaction-record.json?propertyAddress.${field}=${encodeURIComponent(value)}&min-transactionDate=${year}-01-01&max-transactionDate=${year}-12-31&${STANDARD_SALES_ONLY}&_page=0&_pageSize=${LAND_REGISTRY_PAGE_SIZE}`,
      ),
    ),
  );

  if (landRegistryRes.some((r) => !r.ok)) {
    throw new Error("Unable to retrieve land registry data. Please try again.");
  }

  return Promise.all(landRegistryRes.map((r) => r.json()));
}

async function getLandRegistryAreaNames(postcode) {
  const locationNames = await fetch(
    `https://landregistry.data.gov.uk/data/ppi/transaction-record.json?propertyAddress.postcode=${postcode}&_pageSize=1`,
  );

  if (!locationNames.ok) {
    throw new Error(
      "Unable to retrieve the property address from Land Registry. Please try again.",
    );
  }

  return locationNames.json() ?? null;
}

function countSales(data) {
  return data.reduce((total, r) => total + (r.result?.items?.length ?? 0), 0);
}

// Searches from the narrowest area outwards and stops at the first one with
// at least MIN_SALES_FOR_TREND sales, so a quiet postcode doesn't end up with
// a handful of sales and no trend. If no area gets there, the one with the
// most sales is used and `belowThreshold` is set.
export async function getLandRegistryData(postcode, fallbackDistrict, years) {
  const names = await getLandRegistryAreaNames(postcode);

  const locality = names?.result?.items[0]?.propertyAddress?.locality;
  const district = names?.result?.items[0]?.propertyAddress?.district;
  const streetName = names?.result?.items[0]?.propertyAddress?.street;

  const levels = [
    { field: "locality", value: locality, areaUsed: "locality" },
    { field: "district", value: district, areaUsed: "district" },
    { field: "district", value: fallbackDistrict, areaUsed: "admin_district" },
  ];

  const searched = new Set();
  let best = null;

  for (const level of levels) {
    // No name for this level, or the same search as one already made
    // (e.g. the Land Registry district is the postcodes.io district).
    const key = `${level.field}:${level.value?.toUpperCase()}`;
    if (!level.value || searched.has(key)) continue;
    searched.add(key);

    const data = await fetchLandRegistryData(level.field, level.value, years);
    const sales = countSales(data);
    devLog(`Land Registry ${level.areaUsed} ${level.value}: ${sales} sales`);

    if (!best || sales > best.sales) best = { ...level, data, sales };
    if (sales >= MIN_SALES_FOR_TREND) break;
  }

  return {
    data: best?.data ?? [],
    locality,
    district,
    streetName,
    areaUsed: best?.areaUsed ?? null,
    areaName: best?.value ?? null,
    belowThreshold: !best || best.sales < MIN_SALES_FOR_TREND,
  };
}
