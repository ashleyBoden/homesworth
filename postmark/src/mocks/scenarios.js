// Named situations to test against. A scenario is the postcode to search,
// plus any handlers that change how an API behaves for that test.
//
//   const { postcode } = setScenario("warsopVale");
//   renderResults(postcode);
//
// The extra handlers are removed after each test (see src/test/setup.js).
import { http, HttpResponse } from "msw";
import { server } from "./server";
import { handlers, LAND_REGISTRY, POLICE_UK } from "./handlers";

export const scenarios = {
  // Glen Parva, Leicester: normal data from every API.
  healthy: { postcode: "LE2 9TB" },

  // Too few sales in the Warsop Vale locality (trimmed to 10), so the Land
  // Registry search widens to the Mansfield district. There's no crime
  // fixture, so Police UK returns no crimes ("No crime data available").
  noSalesPostcode: {
    postcode: "NG20 8XQ",
    handlers: [
      http.get(LAND_REGISTRY, ({ request }) => {
        const query = new URL(request.url).searchParams;
        if (query.has("propertyAddress.locality")) {
          return HttpResponse.json({ result: { items: [] } });
        }
      }),
    ],
  },

  // Bulwell, Nottingham: Nottinghamshire hasn't published the latest month
  // (2026-10 has no crimes), so the crime window moves back a month.
  nottsLatestMonthMissing: { postcode: "NG6 8JU" },

  // Manchester: Greater Manchester Police don't publish to police.uk, so no
  // crime is requested and crime isn't scored.
  greaterManchester: { postcode: "M1 1AE" },

  // The first crime request is rate-limited (429); the app waits a second,
  // retries it and gets the normal data. Uses the healthy postcode, whose
  // crime results the app caches: test it in its own file (see TESTING.md).
  policeRateLimited: {
    postcode: "LE2 9TB",
    handlers: [
      http.get(
        `${POLICE_UK}/crimes-street/all-crime`,
        () => new HttpResponse(null, { status: 429 }),
        { once: true },
      ),
    ],
  },

  // postcodes.io answers 404 "Invalid postcode".
  invalidPostcode: { postcode: "NOTAPOSTCODE" },
};

// Applies a scenario's handlers for the current test and returns the
// scenario, e.g. `const { postcode } = setScenario("healthy")`.
export function setScenario(name) {
  const scenario = scenarios[name];
  if (!scenario) {
    throw new Error(
      `No scenario "${name}". Choose from: ${Object.keys(scenarios).join(", ")}`,
    );
  }
  if (scenario.handlers) server.use(...scenario.handlers);
  return scenario;
}
