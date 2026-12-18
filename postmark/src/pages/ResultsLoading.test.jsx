// The loading screen follows the real API progress. Its own file because the
// crime results are cached per test file (see TESTING.md).
import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "../mocks/server";
import { setScenario } from "../mocks/scenarios";
import {
  LAND_REGISTRY,
  POLICE_UK,
  POSTCODES_IO,
} from "../mocks/handlers";
import { OVERPASS_SERVERS } from "../constants/overpassServers";
import { renderResults } from "../test/renderResults";
import { unavailableMessages } from "../constants/dataCoverage";

// A promise to release by hand.
function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, release: () => resolve() };
}

// Handlers that hold each request until `gate` is released, then return
// nothing, so MSW falls through to the normal fixture handler.
const held = (gate) => async () => {
  await gate.promise;
};

function holdPostcode(gate) {
  return http.get(`${POSTCODES_IO}/postcodes/:postcode`, held(gate));
}
function holdLandRegistry(gate) {
  return http.get(LAND_REGISTRY, held(gate));
}
function holdCrime(gate) {
  return [
    http.get(`${POLICE_UK}/crime-last-updated`, held(gate)),
    http.get(`${POLICE_UK}/crimes-street/all-crime`, held(gate)),
  ];
}
function holdOverpass(gate) {
  return OVERPASS_SERVERS.map((url) => http.post(url, held(gate)));
}

const progressCard = () =>
  screen.getByRole("status", { name: "Loading progress" });

// The list item for a step; its text ends with the status read to screen
// readers ("done", "in progress", "waiting" or "couldn't load").
const step = (label) =>
  within(progressCard()).getByText(label).closest("li");

const STEPS = {
  postcode: "Finding your postcode",
  prices: "Checking house prices",
  crime: "Looking up crime stats",
  amenities: "Finding amenities nearby",
};

describe("Results loading screen", () => {
  it("ticks each step as its API settles, running the first unfinished one", async () => {
    const { postcode } = setScenario("healthy");
    const gates = {
      postcode: deferred(),
      prices: deferred(),
      crime: deferred(),
      amenities: deferred(),
    };
    server.use(
      holdPostcode(gates.postcode),
      holdLandRegistry(gates.prices),
      ...holdCrime(gates.crime),
      ...holdOverpass(gates.amenities),
    );

    renderResults(postcode);

    // Nothing has settled: the postcode lookup is running.
    expect(
      screen.getByRole("heading", { name: "Scoring LE2 9TB" }),
    ).toBeInTheDocument();
    expect(step(STEPS.postcode)).toHaveTextContent(/in progress$/);
    expect(step(STEPS.prices)).toHaveTextContent(/waiting$/);
    expect(step(STEPS.crime)).toHaveTextContent(/waiting$/);
    expect(step(STEPS.amenities)).toHaveTextContent(/waiting$/);
    expect(screen.getByText("Step 1 of 4")).toBeInTheDocument();
    expect(
      screen.getByText("Postcode details come from postcodes.io."),
    ).toBeInTheDocument();

    gates.postcode.release();
    await waitFor(() =>
      expect(step(STEPS.postcode)).toHaveTextContent(/done$/),
    );
    expect(step(STEPS.prices)).toHaveTextContent(/in progress$/);
    expect(
      screen.getByText("House prices come from HM Land Registry."),
    ).toBeInTheDocument();

    // Crime and house prices run in parallel. Crime finishing first ticks
    // crime, but house prices is still the step running.
    gates.crime.release();
    await waitFor(() => expect(step(STEPS.crime)).toHaveTextContent(/done$/));
    expect(step(STEPS.prices)).toHaveTextContent(/in progress$/);
    expect(step(STEPS.amenities)).toHaveTextContent(/waiting$/);
    expect(screen.getByText("Step 2 of 4")).toBeInTheDocument();
    expect(
      screen.getByText("House prices come from HM Land Registry."),
    ).toBeInTheDocument();

    gates.prices.release();
    await waitFor(() =>
      expect(step(STEPS.prices)).toHaveTextContent(/done$/),
    );
    expect(step(STEPS.amenities)).toHaveTextContent(/in progress$/);
    expect(screen.getByText("Step 4 of 4")).toBeInTheDocument();
    expect(
      screen.getByText("Amenities are searched within 5 km."),
    ).toBeInTheDocument();

    // The last step settles: the results replace the loading screen.
    gates.amenities.release();
    expect(
      await screen.findByRole("region", { name: "House prices" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: "Loading progress" }),
    ).not.toBeInTheDocument();
  });

  it("marks a failed API's step as finished without a tick and moves on", async () => {
    const { postcode } = setScenario("healthy");
    const amenities = deferred();
    server.use(
      http.get(LAND_REGISTRY, () => new HttpResponse(null, { status: 500 })),
      ...holdOverpass(amenities),
    );

    renderResults(postcode);

    await waitFor(() =>
      expect(step(STEPS.prices)).toHaveTextContent(/couldn't load$/),
    );
    expect(step(STEPS.amenities)).toHaveTextContent(/in progress$/);

    amenities.release();
    const priceCard = await screen.findByRole("region", {
      name: "House prices",
    });
    expect(
      within(priceCard).getByText(unavailableMessages.housePrices.failed),
    ).toBeInTheDocument();
  });

  it("still finishes loading when every API but postcodes.io fails", async () => {
    const { postcode } = setScenario("nottsLatestMonthMissing");
    const fail = () => new HttpResponse(null, { status: 500 });
    server.use(
      http.get(LAND_REGISTRY, fail),
      http.get(`${POLICE_UK}/crime-last-updated`, fail),
      http.get(`${POLICE_UK}/crimes-street/all-crime`, fail),
      ...OVERPASS_SERVERS.map((url) => http.post(url, fail)),
    );

    renderResults(postcode);

    expect(
      await screen.findByRole("region", { name: "Crime" }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: "Loading progress" }),
    ).not.toBeInTheDocument();
  });
});
