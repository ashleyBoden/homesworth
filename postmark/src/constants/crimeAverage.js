// Built-up area average for the Crime card's reference line: recorded crimes
// per month in an area the size of a Police UK street-level search (a 1-mile
// radius, about 8.13 km²), for built-up areas in England & Wales.
//
//   5,200,000 crimes a year (ONS police recorded crime, excluding fraud and
//   computer misuse, year ending March 2026)
//   ÷ 12 months ÷ 15,261 km² of built-up land × 8.13 km²
//   ≈ 230
//
// Built-up land = 11.0% of England's 130,279 km² + 930 km² in Wales. Source:
// ONS, "Towns and cities, characteristics of built-up areas, England and
// Wales: Census 2021":
// https://www.ons.gov.uk/peoplepopulationandcommunity/housing/articles/townsandcitiescharacteristicsofbuiltupareasenglandandwales/census2021
//
// Built-up land only, because most land is countryside with little crime:
// averaging over all of it gave about 23, which put the line near zero and made
// almost any town look far above average. It runs slightly high, because it
// counts all crime as happening in built-up areas.
//
// ONS recorded crime doesn't include anti-social behaviour, so the local line
// it's compared with leaves anti-social behaviour out too.
//
// Refresh quarterly when ONS publishes "Crime in England and Wales":
// https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/bulletins/crimeinenglandandwales/latest
export const BUILT_UP_MONTHLY_CRIME_AVERAGE = 230;
