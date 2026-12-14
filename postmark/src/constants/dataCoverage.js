// Countries (as returned by postcodes.io `country`) each data source doesn't cover.
export const landRegistryUncoveredCountries = ["Scotland", "Northern Ireland"];

// Police forces that don't publish street-level crime to data.police.uk. Their
// postcodes skip the crime requests and leave crime out of the score: crimes
// from neighbouring forces or British Transport Police would otherwise make
// the area look very safe.
//   pfaCode:    police force area code, as postcodes.io gives in `codes.pfa`
//   policeUkId: force id, as Police UK's locate-neighbourhood gives in `force`
export const crimeUnpublishedForces = [
  {
    pfaCode: "E23000005",
    policeUkId: "greater-manchester",
    name: "Greater Manchester Police",
  },
];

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
    forceNotPublished: (force) =>
      `${force} doesn't publish crime data to police.uk, so we can't show crime for this area.`,
  },
};
