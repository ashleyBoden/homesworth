// England & Wales average for the Crime card's reference line: recorded crimes
// per month in an area the size of a Police UK street-level search (a 1-mile
// radius, about 8.13 km²).
//
//   5,200,000 crimes a year (ONS police recorded crime, excluding fraud and
//   computer misuse, year ending March 2026)
//   ÷ 12 months ÷ 151,058 km² (England 130,279 + Wales 20,779) × 8.13 km²
//   ≈ 23
//
// ONS recorded crime doesn't include anti-social behaviour, so the local line
// it's compared with leaves anti-social behaviour out too.
//
// Refresh quarterly when ONS publishes "Crime in England and Wales":
// https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/bulletins/crimeinenglandandwales/latest
export const ENGLAND_WALES_MONTHLY_CRIME_AVERAGE = 23;
