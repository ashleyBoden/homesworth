# Testing

Component tests use [Vitest](https://vitest.dev/) with jsdom, [Testing Library](https://testing-library.com/docs/react-testing-library/intro/) and [MSW](https://mswjs.io/), which answers the app's API requests with saved responses. No test touches the real APIs.

Playwright's mobile layout checks are separate: `npm run test:mobile` (see `playwright.config.js`).

## Running tests

```bash
npm test            # run every test once
npm run test:watch  # re-run tests as files change
npm test -- Results # only test files whose path contains "Results"
```

Tests live next to the code they test, named `*.test.jsx` (or `.test.js`), anywhere under `src/`. Vitest hides `console` output from passing tests; add `--silent=false` to see it.

## How it fits together

| File | What it does |
|---|---|
| `vite.config.js` (`test`) | jsdom environment, setup file, which files are tests |
| `src/test/setup.js` | Runs before each test file: jest-dom matchers, MSW server, browser APIs jsdom lacks |
| `src/test/renderResults.jsx` | `renderResults(postcode)`: renders the results page as if that postcode was searched |
| `src/mocks/handlers.js` | The fake APIs: postcodes.io, Land Registry, Police UK, Overpass and the NextGIS proxy |
| `src/mocks/fixtures/` | The saved responses the handlers return |
| `src/mocks/scenarios.js` | Named scenarios and `setScenario()` |
| `src/pages/Results.test.jsx` | The example test |
| `src/components/results/AmenitiesCard.test.jsx` | The amenities rows and tiles, and the 5 km search for types with too few places within 1 km |
| `src/pages/ResultsLoading.test.jsx` | The loading screen's steps follow the API calls; a failed API still finishes loading |

The setup file also:

- **turns off `import.meta.env.DEV`**, so the app fetches Overpass data like it does in production instead of using `src/mockData/sampleOverpass.json`.
- **fixes "today" at 14 Dec 2026**, so the five years of Land Registry sales (2022–2026) match the fixtures. Only `Date` is changed; timers run normally. Don't call `vi.useRealTimers()` in a test, which would undo it.
- **makes `prefers-reduced-motion` match**, so the score and charts show their final values without animating. Every other media query is false, so the desktop layout renders.
- **fails the test on any request without a handler** (`onUnhandledFrame: "error"`).

## Scenarios

Each handler looks up the fixture for the postcode (or its coordinates) in the request. So which postcode you search mostly decides what the APIs return. `setScenario(name)` returns the scenario's postcode and switches on any extra handlers it needs, for that test only.

| Scenario | Postcode | What happens |
|---|---|---|
| `healthy` | LE2 9TB | Normal data everywhere |
| `warsopVale` | NG20 8XQ | 10 sales in the locality, so Land Registry widens to the Mansfield district. No crime fixture: "No crime data available" |
| `nottsLatestMonthMissing` | NG6 8JU | 2026-10 has no crimes, so the crime window moves back a month ("Oct 2026 not yet published") |
| `greaterManchester` | M1 1AE | GMP doesn't publish crime: no crime requests, crime not scored |
| `policeRateLimited` | LE2 9TB | The first crime request gets a 429; the app retries after 1s and succeeds |
| `invalidPostcode` | NOTAPOSTCODE | postcodes.io 404: the "We couldn't find that postcode" page |

```jsx
const { postcode } = setScenario("warsopVale");
renderResults(postcode);
const card = await screen.findByRole("region", { name: "House prices" }, { timeout: 3000 });
```

### Two things to know

1. **Crime results are cached for the whole test file.** `src/api/crimeAPI.js` keeps results per location (and the latest month) in module variables. A second test in the same file that searches the same postcode makes no crime requests. That matters for `policeRateLimited`, which shares LE2 9TB with `healthy`. Put tests that depend on crime requests for the same postcode in separate files. Each test file gets fresh modules.
2. **`policeRateLimited` takes over a second** because of the app's retry wait. Pass a `timeout` of 3000 or more to `findBy...`.

### Changing an API for one test

Use `server.use()` inside the test. Handlers added this way take priority, and the setup file removes them after the test:

```js
import { http, HttpResponse } from "msw";
import { server } from "../mocks/server";
import { LAND_REGISTRY } from "../mocks/handlers";

server.use(http.get(LAND_REGISTRY, () => new HttpResponse(null, { status: 500 })));
```

Add `{ once: true }` as a third argument to `http.get` to answer only the first matching request (see `policeRateLimited`). If you'll reuse an override, add it to `scenarios.js` as a named scenario with a `handlers` list.

### Holding a request

To check what shows while a request is in flight (as `ResultsLoading.test.jsx` does), add a handler that waits on a promise you resolve in the test and then returns nothing. MSW then falls through to the normal handler, so the request gets its usual fixture once released.

## Fixtures

Fixtures are real API responses cut down to the fields the app reads, with a handful of items each. Counts are small on purpose: a fixture month has about 15 crimes, not 200. So test behaviour and figures worked out from the fixtures, not real-world numbers.

```
src/mocks/fixtures/
  crime-last-updated.json      Police UK latest month (shared)
  invalid-postcode.json        postcodes.io 404 body (any postcode without a folder)
  overpass.json                Overpass places (shared by every postcode)
  LE2_9TB/                     one folder per postcode, "_" for the space
    postcodes-io.json          postcodes.io lookup
    land-registry.json         { addressLookup, sales: { "locality=GLEN PARVA": [...] } }
    police-uk.json             { crimes: { "2026-01": [...], ... } }
    locate-neighbourhood.json  Police UK force (only used without codes.pfa)
```

Leave out a file and that API returns its "nothing here" answer: no sales, no crimes, or a 404.

`overpass.json` is the app's dev sample (`src/mockData/sampleOverpass.json`) moved to sit around LE2 9TB, because the public Overpass servers couldn't be reached when the fixtures were made. Every postcode gets the same places, so amenity distances are only realistic for LE2 9TB.

### Adding a postcode

1. Create `src/mocks/fixtures/<POSTCODE>/` (e.g. `DE22_3DA`). `fixtures/index.js` picks it up automatically.
2. Save the postcodes.io response and trim `result` to the fields the app uses: `postcode`, `country`, `region`, `admin_district`, `admin_ward`, `pfa`, `latitude`, `longitude`, `codes.pfa`.
   ```bash
   curl -s https://api.postcodes.io/postcodes/DE223DA
   ```
3. For house prices, save the address lookup as `addressLookup`, keeping `result.items[0].propertyAddress`. Then add a few sales per year for each area the search will try, under `"locality=NAME"` or `"district=NAME"` in capitals. Each sale needs `pricePaid`, `transactionDate`, `propertyType._about` and `propertyAddress`. The search stops at the first area with 20 or more sales across the five years.
   ```bash
   curl -s "https://landregistry.data.gov.uk/data/ppi/transaction-record.json?propertyAddress.postcode=DE22%203DA&_pageSize=1"
   ```
4. For crime, add the months the app will ask for under `crimes`: four, one per quarter, ending at the month in `crime-last-updated.json`. Keep each crime's `category`, `location_type`, `id` and `month`. The `latitude`/`longitude` in `postcodes-io.json` are what link the crime requests to this folder.
   ```bash
   curl -s "https://data.police.uk/api/crimes-street/all-crime?lat=52.91&lng=-1.50&date=2026-10"
   ```
   Police UK rate-limits bursts, so fetch one month at a time.
5. Add a named scenario to `scenarios.js` if it's a situation worth naming.

### Adding a handler

For an API the app doesn't call yet, add an `http.get` or `http.post` to the `handlers` list in `src/mocks/handlers.js`, with its fixture under `fixtures/`. Because unhandled requests fail the test, a missing handler shows up straight away as an error naming the URL.
