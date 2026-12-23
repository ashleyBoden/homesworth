// Loads every fixture. Each postcode has a folder (the postcode with "_" for
// the space, e.g. LE2_9TB) holding the responses the APIs give for it:
//
//   postcodes-io.json          postcodes.io lookup
//   land-registry.json         { addressLookup, sales: { "locality=NAME": [...] } }
//   police-uk.json             { crimes: { "2026-10": [...] } }
//   locate-neighbourhood.json  Police UK force lookup (only used without codes.pfa)
//
// A new folder is picked up automatically; see TESTING.md.
import crimeLastUpdated from "./crime-last-updated.json";
import invalidPostcode from "./invalid-postcode.json";
import overpass from "./overpass.json";
import overpassSpecial from "./overpass-special.json";

export { crimeLastUpdated, invalidPostcode, overpass, overpassSpecial };

const files = import.meta.glob("./*/*.json", { eager: true, import: "default" });

// { "LE2 9TB": { "postcodes-io": {...}, "land-registry": {...}, ... }, ... }
export const fixturesByPostcode = {};
for (const [path, data] of Object.entries(files)) {
  const [, folder, file] = path.match(/^\.\/(.+)\/(.+)\.json$/);
  const postcode = folder.replace("_", " ");
  fixturesByPostcode[postcode] ??= {};
  fixturesByPostcode[postcode][file] = data;
}
