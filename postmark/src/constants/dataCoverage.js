// Countries (as returned by postcodes.io `country`) each data source doesn't cover.
export const landRegistryUncoveredCountries = ["Scotland", "Northern Ireland"];

// Shown on a card in place of its stats when that category can't be scored.
export const unavailableMessages = {
  housePrices: {
    notCovered: "Land Registry only covers England and Wales",
    failed: "Couldn't load house price data",
    noData: "No recent sales found in this area",
  },
  crime: {
    failed: "Couldn't load crime data",
    noData: "No crime data available for this area",
  },
};
