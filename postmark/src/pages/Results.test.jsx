// Example test: copy this pattern for the other scenarios (see TESTING.md).
import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { setScenario } from "../mocks/scenarios";
import { renderResults } from "../test/renderResults";
import PriceTrendChart from "../components/results/PriceTrendChart";

describe("Results page", () => {
  it("shows the crime card and overall score for a healthy postcode", async () => {
    // 1. Choose a scenario (src/mocks/scenarios.js). It gives the postcode
    //    to search and switches on any extra handlers it needs: "healthy"
    //    needs none, the default handlers serve its fixtures.
    const { postcode } = setScenario("healthy");

    // 2. Render the results page as if that postcode had been searched.
    renderResults(postcode);

    // 3. Wait for the page to load. `findBy...` keeps retrying until the
    //    element appears or the timeout passes (1s by default; the page makes
    //    a dozen requests, so allow longer). A <section> with a heading is a
    //    "region" named after that heading.
    const crimeCard = await screen.findByRole(
      "region",
      { name: "Crime" },
      { timeout: 3000 },
    );

    // 4. Check what's inside the card. `within` limits the search to it.
    //    15 is the average of the 4 sampled months in
    //    src/mocks/fixtures/LE2_9TB/police-uk.json (15, 14, 15 and 16).
    expect(
      within(crimeCard).getByText("Average crimes a month"),
    ).toBeInTheDocument();
    expect(within(crimeCard).getByText("15")).toBeInTheDocument();

    // 5. The score card shows the overall score. The ring's number is hidden
    //    from screen readers, which get it as text like "7.4 out of 10", so
    //    match that rather than an exact score. The weights drawer (a closed
    //    <dialog> inside the card) repeats the score, so it's ignored here.
    const scoreCard = screen.getByRole("region", { name: "Homesworth score" });
    expect(
      within(scoreCard).getByText(/^\d+\.\d out of 10$/, {
        ignore: "dialog *",
      }),
    ).toBeInTheDocument();
  });

  it("shows a no-data crime card and leaves crime out of the score for Greater Manchester", async () => {
    const { postcode } = setScenario("greaterManchester");

    renderResults(postcode);

    const crimeCard = await screen.findByRole(
      "region",
      { name: "Crime" },
      { timeout: 3000 },
    );

    expect(
      within(crimeCard).queryByText("Average crimes a month"),
    ).not.toBeInTheDocument();

    const scoreCard = screen.getByRole("region", { name: "Homesworth score" });
    expect(within(scoreCard).getByText("No data")).toBeInTheDocument();

    expect(
      within(crimeCard).getByText(
        "Greater Manchester Police doesn't publish crime data to police.uk, so we can't show crime for this area.",
      ),
    ).toBeInTheDocument();
  });

  it("when a postcode has no sales the search should fall back to district-wide", async () => {
    const { postcode } = setScenario("noSalesPostcode");

    renderResults(postcode);

    const priceCard = await screen.findByRole(
      "region",
      { name: "House prices" },
      { timeout: 3000 },
    );

    expect(
      within(priceCard).queryByText(/district-wide/),
    ).not.toBeInTheDocument();
    expect(within(priceCard).getByText(/Mansfield/)).toBeInTheDocument();
  });

  it("shows we couldn't find that postcode when an invalid postcode is entered", async () => {
    const { postcode } = setScenario("invalidPostcode");

    const cardHeaders = [
      "House prices",
      "Getting around",
      "Commuting",
      "Schools",
      "Nearby amenities",
      "Crime",
    ];

    renderResults(postcode);

    const notFound = await screen.findByRole(
      "region",
      { name: /couldn't find that postcode/ },
      { timeout: 3000 },
    );

    cardHeaders.forEach((header) => {
      expect(within(notFound).queryByText(header)).not.toBeInTheDocument();
    });
  });
});
