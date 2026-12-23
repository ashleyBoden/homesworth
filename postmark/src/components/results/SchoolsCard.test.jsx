// The Schools card's filter: Mainstream, Special schools or Both, the wider
// special schools search and the score. Special schools come from
// src/mocks/fixtures/overpass-special.json, around LE2 9TB:
//
//   Meadow View Special School  0.6 km  ages 4–11   Primary
//   Willow Tree School          2 km    no ages     Primary + Secondary
//   Brookside Academy           3 km    ages 11–19  Secondary
//   Little Acorns School        30 km   ages 2–5    Nursery + Primary
//   Riverside Special School    120 km  ages 3–11   Nursery + Primary
//
// So Primary and Secondary are found within 5 km (in the page's own 5 km
// search), and Nursery needs the 50 km step.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../../mocks/server";
import {
  isSpecialSchoolsQuery,
  overpassQueryOf,
  schoolSearchIn,
  specialSchoolsWithin,
} from "../../mocks/handlers";
import { overpassSpecial } from "../../mocks/fixtures";
import { OVERPASS_SERVERS } from "../../constants/overpassServers";
import { SCHOOL_FILTER_KEY } from "../../constants/schoolFilters";
import { setScenario } from "../../mocks/scenarios";
import { renderResults } from "../../test/renderResults";

// The radius (km) of each special schools search the page makes, in order.
let specialSearches;
async function recordSpecialSearch({ request }) {
  const query = await overpassQueryOf(request.clone());
  if (isSpecialSchoolsQuery(query)) {
    specialSearches.push(schoolSearchIn(query).radiusKm);
  }
}
beforeEach(() => {
  specialSearches = [];
  server.events.on("request:start", recordSpecialSearch);
});
afterEach(() => {
  server.events.removeListener("request:start", recordSpecialSearch);
});

// Special schools queries get `respond(query)` instead of the fixture.
function answerSpecialSearches(respond) {
  server.use(
    ...OVERPASS_SERVERS.map((url) =>
      http.post(url, async ({ request }) => {
        const query = await overpassQueryOf(request.clone());
        if (isSpecialSchoolsQuery(query)) return respond(query);
      }),
    ),
  );
}

function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, release: () => resolve() };
}

async function showResults({ mobile = false } = {}) {
  if (mobile) switchToMobileLayout();
  const { postcode } = setScenario("healthy");
  renderResults(postcode);
  return screen.findByRole("region", { name: "Schools" }, { timeout: 3000 });
}

const filterButton = (card) =>
  within(card).getByRole("button", { name: /^Showing:/ });

async function chooseFilter(user, card, label) {
  await user.click(filterButton(card));
  const menu = within(card).getByRole("menu", { name: "Schools to show" });
  await user.click(
    within(menu).getByRole("menuitemradio", { name: new RegExp(`^${label}`) }),
  );
}

const panel = (card) => within(card).getByRole("tabpanel");

// The layout the media query picks. setup.js makes every query false
// (desktop); this makes the mobile one match for one test.
const desktopMatchMedia = window.matchMedia;
function switchToMobileLayout() {
  window.matchMedia = (query) => ({
    ...desktopMatchMedia(query),
    matches:
      query.includes("max-width: 900px") ||
      query.includes("prefers-reduced-motion"),
  });
}
afterEach(() => {
  window.matchMedia = desktopMatchMedia;
});

describe("Schools filter", () => {
  it("shows mainstream schools by default and never searches for special schools", async () => {
    const user = userEvent.setup();
    const card = await showResults();

    expect(filterButton(card)).toHaveAccessibleName(
      "Showing: Mainstream. Change schools to show",
    );
    expect(
      within(panel(card)).getByText("Rufford Primary and Nursery School"),
    ).toBeInTheDocument();
    // Within 1 km, but special.
    expect(
      within(card).queryByText("Meadow View Special School"),
    ).not.toBeInTheDocument();

    for (const tab of ["Secondary", "Nursery", "Primary"]) {
      await user.click(within(card).getByRole("tab", { name: tab }));
    }
    expect(specialSearches).toEqual([]);
  });

  it("shows only special schools, nearest first, for Special schools", async () => {
    const user = userEvent.setup();
    const card = await showResults();

    await chooseFilter(user, card, "Special schools");

    expect(filterButton(card)).toHaveAccessibleName(
      "Showing: Special schools. Change schools to show",
    );
    const primary = within(panel(card));
    expect(primary.getByText("Closest")).toBeInTheDocument();
    expect(primary.getByText("Meadow View Special School")).toBeInTheDocument();
    expect(primary.getByText("600 metres")).toBeInTheDocument();
    expect(primary.getByText("Second closest")).toBeInTheDocument();
    expect(primary.getByText("Willow Tree School")).toBeInTheDocument();
    expect(
      primary.queryByText("Rufford Primary and Nursery School"),
    ).not.toBeInTheDocument();

    // Brookside's ages (11–19) put it in Secondary only; Willow Tree has no
    // ages or other clues, so it shows under Primary and Secondary.
    await user.click(within(card).getByRole("tab", { name: "Secondary" }));
    expect(
      within(panel(card)).getByText("Willow Tree School"),
    ).toBeInTheDocument();
    expect(
      within(panel(card)).getByText("Brookside Academy"),
    ).toBeInTheDocument();
    expect(
      within(panel(card)).queryByText("Meadow View Special School"),
    ).not.toBeInTheDocument();

    // Both found within the page's own 5 km search: no wider search.
    expect(specialSearches).toEqual([]);
  });

  it("shows the closest mainstream and the closest special school for Both", async () => {
    const user = userEvent.setup();
    const card = await showResults();

    await chooseFilter(user, card, "Both");

    const tiles = within(panel(card));
    expect(tiles.getByText("Closest mainstream")).toBeInTheDocument();
    expect(
      tiles.getByText("Rufford Primary and Nursery School"),
    ).toBeInTheDocument();
    expect(tiles.getByText("Closest special school")).toBeInTheDocument();
    expect(tiles.getByText("Meadow View Special School")).toBeInTheDocument();
    // One of each, not the two closest overall (Willow Tree is the second
    // closest special school).
    expect(tiles.queryByText("Willow Tree School")).not.toBeInTheDocument();
    expect(tiles.queryByText("Second closest")).not.toBeInTheDocument();
  });

  it("doesn't say it's searching further out during the first 5 km search", async () => {
    // Hold the page's own 5 km search, which the 5 km step reuses.
    const gate = deferred();
    server.use(
      ...OVERPASS_SERVERS.map((url) =>
        http.post(url, async ({ request }) => {
          const query = await overpassQueryOf(request.clone());
          if (!isSpecialSchoolsQuery(query) && query.includes("around:5000")) {
            await gate.promise;
          }
        }),
      ),
    );
    localStorage.setItem(SCHOOL_FILTER_KEY, "special");
    const user = userEvent.setup();
    const card = await showResults();

    // No secondary-age special school within 1 km.
    await user.click(within(card).getByRole("tab", { name: "Secondary" }));
    expect(
      within(panel(card)).getByText("Searching up to 5 km…"),
    ).toBeInTheDocument();
    expect(within(card).queryByText(/further out/)).not.toBeInTheDocument();
    expect(
      within(card).getByText("Searching up to 5 km for special schools"),
    ).toBeInTheDocument();

    await chooseFilter(user, card, "Both");
    expect(
      within(panel(card)).getByText("Searching up to 5 km…"),
    ).toBeInTheDocument();
    expect(within(card).queryByText(/further out/)).not.toBeInTheDocument();

    gate.release();
    // Both shows the closest one: Willow Tree (2 km) rather than Brookside.
    expect(
      await within(card).findByText("Willow Tree School"),
    ).toBeInTheDocument();
    // Found within 5 km, so no wider search was sent.
    expect(specialSearches).toEqual([]);
  });

  it("searches 50 km out only for a tab with no special school within 5 km, once", async () => {
    const user = userEvent.setup();
    const gate = deferred();
    answerSpecialSearches(async () => {
      await gate.promise; // then falls through to the fixture
    });
    const card = await showResults();

    await chooseFilter(user, card, "Special schools");
    expect(specialSearches).toEqual([]);

    await user.click(within(card).getByRole("tab", { name: "Nursery" }));
    expect(
      within(panel(card)).getByText("Searching further out…"),
    ).toBeInTheDocument();
    expect(
      within(panel(card)).getByText(
        "No nursery-age special schools within 5 km",
      ),
    ).toBeInTheDocument();
    expect(panel(card)).toHaveAttribute("aria-busy", "true");
    expect(
      within(card).getByText("Searching further out for special schools"),
    ).toBeInTheDocument();

    gate.release();
    expect(
      await within(card).findByText("Little Acorns School"),
    ).toBeInTheDocument();
    expect(within(panel(card)).getByText("30.0 km")).toBeInTheDocument();
    expect(specialSearches).toEqual([50]);

    // Results are kept for the postcode: no repeat when coming back, and
    // none when switching to Both.
    await user.click(within(card).getByRole("tab", { name: "Primary" }));
    await user.click(within(card).getByRole("tab", { name: "Nursery" }));
    await chooseFilter(user, card, "Both");
    expect(
      within(panel(card)).getByText("Little Acorns School"),
    ).toBeInTheDocument();
    expect(specialSearches).toEqual([50]);
  });

  it("goes on to 200 km when there's still none within 50 km", async () => {
    const user = userEvent.setup();
    const withoutLittleAcorns = overpassSpecial.elements.filter(
      (el) => el.tags.name !== "Little Acorns School",
    );
    answerSpecialSearches((query) =>
      HttpResponse.json({
        elements: specialSchoolsWithin(query, withoutLittleAcorns),
      }),
    );
    const card = await showResults();

    await chooseFilter(user, card, "Special schools");
    await user.click(within(card).getByRole("tab", { name: "Nursery" }));

    expect(
      await within(card).findByText("Riverside Special School"),
    ).toBeInTheDocument();
    expect(within(panel(card)).getByText("120.0 km")).toBeInTheDocument();
    expect(specialSearches).toEqual([50, 200]);
  });

  it("says none were found only after searching 200 km", async () => {
    const user = userEvent.setup();
    answerSpecialSearches(() => HttpResponse.json({ elements: [] }));
    const card = await showResults();

    await chooseFilter(user, card, "Special schools");
    await user.click(within(card).getByRole("tab", { name: "Nursery" }));

    expect(
      await within(card).findByText(
        "No nursery-age special schools within 200 km",
        {
          selector: "p:not([role])",
        },
      ),
    ).toBeInTheDocument();
    expect(specialSearches).toEqual([50, 200]);
  });

  it("shows a failure with Try again, never 'no schools', and retries", async () => {
    const user = userEvent.setup();
    let failing = true;
    answerSpecialSearches(() => {
      if (failing) return new HttpResponse(null, { status: 500 });
    });
    const card = await showResults();

    await chooseFilter(user, card, "Special schools");
    await user.click(within(card).getByRole("tab", { name: "Nursery" }));

    const tryAgain = await within(card).findByRole("button", {
      name: "Try again",
    });
    expect(
      within(panel(card)).getByText("Couldn't load special schools"),
    ).toBeInTheDocument();
    expect(
      within(card).queryByText(/^No .* special schools/),
    ).not.toBeInTheDocument();
    // Every server was tried before giving up.
    expect(specialSearches).toEqual([50, 50, 50]);

    // The other cards are unaffected.
    expect(
      screen.getByRole("region", { name: "Nearby amenities" }),
    ).toHaveTextContent("Tesco Extra");

    failing = false;
    await user.click(tryAgain);
    expect(
      await within(card).findByText("Little Acorns School"),
    ).toBeInTheDocument();
  });

  it("shows the mainstream school straight away in Both while the special search runs", async () => {
    const user = userEvent.setup();
    const gate = deferred();
    answerSpecialSearches(async () => {
      await gate.promise;
    });
    const card = await showResults();

    await chooseFilter(user, card, "Both");
    await user.click(within(card).getByRole("tab", { name: "Nursery" }));

    const tiles = within(panel(card));
    expect(
      tiles.getByText("Rufford Primary and Nursery School"),
    ).toBeInTheDocument();
    expect(tiles.getByText("Closest special school")).toBeInTheDocument();
    expect(tiles.getByText("Searching further out…")).toBeInTheDocument();

    gate.release();
    expect(await tiles.findByText("Little Acorns School")).toBeInTheDocument();
  });
});

describe("Remembering the choice", () => {
  it("remembers the chosen filter for the next search", async () => {
    const user = userEvent.setup();
    const card = await showResults();
    await chooseFilter(user, card, "Both");
    expect(localStorage.getItem(SCHOOL_FILTER_KEY)).toBe("both");
  });

  it("starts with the remembered filter", async () => {
    localStorage.setItem(SCHOOL_FILTER_KEY, "special");
    const card = await showResults();
    expect(filterButton(card)).toHaveAccessibleName(
      "Showing: Special schools. Change schools to show",
    );
    expect(
      within(panel(card)).getByText("Meadow View Special School"),
    ).toBeInTheDocument();
  });

  it("falls back to Mainstream for a value it doesn't know", async () => {
    localStorage.setItem(SCHOOL_FILTER_KEY, "grammar");
    const card = await showResults();
    expect(filterButton(card)).toHaveAccessibleName(
      "Showing: Mainstream. Change schools to show",
    );
  });
});

describe("Mobile", () => {
  it("shows one special school, and one of each for Both", async () => {
    const user = userEvent.setup();
    const card = await showResults({ mobile: true });

    await chooseFilter(user, card, "Special schools");
    let rows = within(panel(card)).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent("Meadow View Special School");
    expect(rows[0]).toHaveTextContent("600 m");

    await chooseFilter(user, card, "Both");
    rows = within(panel(card)).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Closest mainstream");
    expect(rows[1]).toHaveTextContent("Closest special school");
  });
});

describe("Keyboard", () => {
  it("opens with the arrow keys, moves, picks with Enter and returns focus", async () => {
    const user = userEvent.setup();
    const card = await showResults();
    const button = filterButton(card);

    button.focus();
    await user.keyboard("{ArrowDown}");
    expect(button).toHaveAttribute("aria-expanded", "true");
    const item = (name) =>
      within(card).getByRole("menuitemradio", { name: new RegExp(`^${name}`) });
    expect(item("Mainstream")).toHaveFocus();
    expect(item("Mainstream")).toHaveAttribute("aria-checked", "true");

    await user.keyboard("{ArrowDown}");
    expect(item("Special schools")).toHaveFocus();
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(item("Both")).toHaveFocus(); // wraps round
    await user.keyboard("{Home}");
    expect(item("Mainstream")).toHaveFocus();
    await user.keyboard("{End}{Enter}");

    expect(within(card).queryByRole("menu")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    expect(button).toHaveAccessibleName(
      "Showing: Both. Change schools to show",
    );
  });

  it("closes with Escape without changing anything", async () => {
    const user = userEvent.setup();
    const card = await showResults();
    const button = filterButton(card);

    await user.click(button);
    expect(within(card).getByRole("menu")).toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Escape}");

    expect(within(card).queryByRole("menu")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    expect(button).toHaveAccessibleName(
      "Showing: Mainstream. Change schools to show",
    );
  });
});

describe("Score", () => {
  const overallScore = () =>
    within(screen.getByRole("region", { name: "Homesworth score" })).getByText(
      /^\d+\.\d out of 10$/,
      { ignore: "dialog *" },
    ).textContent;

  it("follows the filter", async () => {
    const user = userEvent.setup();
    const card = await showResults();
    const mainstream = overallScore();

    await chooseFilter(user, card, "Special schools");
    const special = overallScore();
    expect(special).not.toBe(mainstream);

    await chooseFilter(user, card, "Both");
    await waitFor(() => expect(overallScore()).not.toBe(special));
    expect(overallScore()).not.toBe(mainstream);
  });
});
