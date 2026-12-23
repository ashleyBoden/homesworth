// The Amenities card and its 5 km search for types with too few places within
// 1 km. Each test says which places exist and how far away they are; the fake
// Overpass answers with the ones inside each query's radius.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import App from "../../App";
import { server } from "../../mocks/server";
import { overpassQueryOf } from "../../mocks/handlers";
import { fixturesByPostcode, overpass } from "../../mocks/fixtures";
import { OVERPASS_SERVERS } from "../../constants/overpassServers";
import { setScenario } from "../../mocks/scenarios";
import { renderResults } from "../../test/renderResults";

const { latitude, longitude } =
  fixturesByPostcode["LE2 9TB"]["postcodes-io"].result;
const KM_PER_DEGREE = 111.195; // of latitude

// A place `km` north of LE2 9TB.
const place = (km, tags) => ({
  type: "node",
  id: Math.round(km * 1000),
  lat: latitude + km / KM_PER_DEGREE,
  lon: longitude,
  tags,
  km,
});
const shop = (name, km) =>
  place(km, { shop: "supermarket", brand: "Brand", ...(name && { name }) });
const gym = (name, km) =>
  place(km, { leisure: "fitness_centre", ...(name && { name }) });

// Everything but shops and gyms, from the normal fixture.
const otherPlaces = overpass.elements.filter(
  (el) => !el.tags.shop && !el.tags.leisure,
);

// Which amenity types an Overpass query asks for.
const typesIn = (query) => [
  ...(query.includes('"shop"="supermarket"') ? ["supermarkets"] : []),
  ...(query.includes('"leisure"=') ? ["gyms"] : []),
];

// Every Overpass search for amenities, as { km, types }, once per server
// tried. The Schools card's own 5 km search isn't one, so it's left out.
let searches;
const wideSearches = () => searches.filter(({ km }) => km === 5);
async function recordSearch({ request }) {
  if (request.method !== "POST") return;
  const query = await overpassQueryOf(request.clone());
  const types = typesIn(query);
  if (types.length) {
    searches.push({ km: query.includes("around:5000") ? 5 : 1, types });
  }
}

// Answers amenity searches from `places`. `wide(query)` can answer the 5 km
// one instead; returning nothing carries on as normal.
function setPlaces(places, { wide } = {}) {
  server.use(
    ...OVERPASS_SERVERS.map((url) =>
      http.post(url, async ({ request }) => {
        const query = await overpassQueryOf(request.clone());
        const types = typesIn(query);
        if (!types.length) return; // the Schools search
        const isWide = query.includes("around:5000");
        const answer = isWide && (await wide?.(query));
        if (answer) return answer;
        const found = places.filter(
          (p) =>
            p.km <= (isWide ? 5 : 1) &&
            types.includes(p.tags.shop ? "supermarkets" : "gyms"),
        );
        return HttpResponse.json({
          elements: isWide ? found : [...otherPlaces, ...found],
        });
      }),
    ),
  );
}

const serverError = () => new HttpResponse(null, { status: 500 });

function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, release: () => resolve() };
}

// setup.js makes the desktop layout match. This switches layout, before the
// page renders or while it's showing.
const desktopMatchMedia = window.matchMedia;
let layoutListeners;
function setLayout(layout) {
  window.matchMedia = (query) => ({
    ...desktopMatchMedia(query),
    matches: query.includes("max-width: 900px")
      ? layout === "mobile"
      : query.includes("prefers-reduced-motion"),
    addEventListener: (_, listener) => layoutListeners.add(listener),
    removeEventListener: (_, listener) => layoutListeners.delete(listener),
  });
  act(() => layoutListeners.forEach((listener) => listener()));
}

beforeEach(() => {
  searches = [];
  layoutListeners = new Set();
  server.events.on("request:start", recordSearch);
});
afterEach(() => {
  server.events.removeListener("request:start", recordSearch);
  window.matchMedia = desktopMatchMedia;
});

async function showCard(layout = "mobile") {
  setLayout(layout);
  const { postcode } = setScenario("healthy");
  renderResults(postcode);
  return within(
    await screen.findByRole(
      "region",
      { name: "Nearby amenities" },
      { timeout: 3000 },
    ),
  );
}

const row = (card, name) => card.getByRole("button", { name });

// Enough of each type for either layout.
const plenty = [
  shop("Aldi", 0.5),
  shop("Tesco Express", 0.6),
  shop("Lidl", 0.7),
  shop("Asda", 0.8),
  shop("Iceland", 0.9),
  gym("Gym Beasts", 0.6),
  gym("PureGym", 0.7),
];

describe("When to search further out", () => {
  it.each(["mobile", "desktop"])(
    "makes one amenities search when both types are found (%s)",
    async (layout) => {
      setPlaces(plenty);
      const card = await showCard(layout);

      expect(card.getByText("Aldi")).toBeInTheDocument();
      expect(card.getByText("Gym Beasts")).toBeInTheDocument();
      expect(searches).toEqual([{ km: 1, types: ["supermarkets", "gyms"] }]);
    },
  );

  it("searches 5 km for the empty type only, and only its row waits", async () => {
    const gate = deferred();
    setPlaces([shop("Aldi", 0.5), gym("Far Gym", 2), gym("Further Gym", 3)], {
      wide: () => gate.promise,
    });
    const card = await showCard();

    // The rest of the page is there while the gyms are searched for.
    expect(screen.getByRole("region", { name: "Crime" })).toBeInTheDocument();
    expect(card.getByText("Aldi")).toBeInTheDocument();
    expect(card.getAllByText("Searching further out…")).toHaveLength(1);

    gate.release();
    const gyms = await card.findByRole("button", { name: "Gym Far Gym 2.0 km" });
    await userEvent.click(gyms);
    expect(card.getByText("Further Gym")).toBeVisible();
    expect(card.getByText("None within 1 km")).toBeVisible();
    expect(wideSearches()).toEqual([{ km: 5, types: ["gyms"] }]);
  });

  it("makes exactly one extra search when both types are empty", async () => {
    setPlaces([shop("Far Shop", 2), gym("Far Gym", 3)]);
    const card = await showCard();

    expect(await card.findByText("Far Shop")).toBeInTheDocument();
    expect(card.getByText("Far Gym")).toBeInTheDocument();
    expect(wideSearches()).toEqual([
      { km: 5, types: ["supermarkets", "gyms"] },
    ]);
  });

  it("says when there's nothing within 5 km", async () => {
    setPlaces([shop("Aldi", 0.5), gym("Too Far Gym", 6)]);
    const card = await showCard();

    expect(await card.findByText("None within 5 km")).toBeInTheDocument();
    expect(card.queryByRole("button")).not.toBeInTheDocument();
  });

  it("doesn't say 'None' when the only places have no name", async () => {
    setPlaces([shop("Aldi", 0.5), gym(null, 0.4)]);
    const card = await showCard();

    expect(
      await card.findByText("No named gyms within 5 km"),
    ).toBeInTheDocument();
  });

  it("doesn't widen or offer a retry when the first search fails", async () => {
    server.use(...OVERPASS_SERVERS.map((url) => http.post(url, serverError)));
    const card = await showCard();

    expect(card.getByText("Couldn't load supermarkets")).toBeInTheDocument();
    expect(card.getByText("Couldn't load gyms")).toBeInTheDocument();
    expect(card.queryByRole("button")).not.toBeInTheDocument();
    expect(wideSearches()).toEqual([]);
  });

  it("ignores a late answer for an earlier postcode", async () => {
    const gate = deferred();
    let wideCount = 0;
    setPlaces([shop("Aldi", 0.5)], {
      // The first postcode's answer is held, then names a gym of its own.
      wide: async () => {
        wideCount += 1;
        if (wideCount > 1) return;
        await gate.promise;
        return HttpResponse.json({ elements: [gym("Old Postcode Gym", 2)] });
      },
    });
    setLayout("mobile");
    const goTo = (postcode) => {
      window.history.pushState({ usr: { postcode } }, "", "/results");
      act(() => {
        window.dispatchEvent(
          new PopStateEvent("popstate", { state: window.history.state }),
        );
      });
    };
    window.history.replaceState({ usr: { postcode: "LE2 9TB" } }, "", "/results");
    render(<App />);
    await screen.findByText("Searching further out…", {}, { timeout: 3000 });

    goTo("NG6 8JU");
    await screen.findByText("None within 5 km", {}, { timeout: 3000 });

    const answered = new Promise((resolve) =>
      server.events.on("response:mocked", resolve),
    );
    gate.release();
    await answered;
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.getByText("None within 5 km")).toBeInTheDocument();
    expect(screen.queryByText("Old Postcode Gym")).not.toBeInTheDocument();
  });
});

describe("When the wider search fails", () => {
  it("offers Try again, which reruns the one search for every empty type", async () => {
    let failing = true;
    setPlaces([shop("Far Shop", 2), gym("Far Gym", 3)], {
      wide: () => (failing ? serverError() : undefined),
    });
    const card = await showCard();

    expect(await card.findByText("Couldn't load gyms")).toBeInTheDocument();
    expect(card.getByText("Couldn't load supermarkets")).toBeInTheDocument();
    expect(card.queryByText(/^None/)).not.toBeInTheDocument();
    // One search, tried on every server.
    expect(wideSearches()).toHaveLength(OVERPASS_SERVERS.length);

    searches = [];
    failing = false;
    await userEvent.click(row(card, "Try again to load gyms"));

    expect(await card.findByText("Far Gym")).toBeInTheDocument();
    expect(card.getByText("Far Shop")).toBeInTheDocument();
    expect(searches).toEqual([{ km: 5, types: ["supermarkets", "gyms"] }]);
  });

  it("can fail again and still be retried", async () => {
    setPlaces([shop("Aldi", 0.5)], { wide: serverError });
    const card = await showCard();

    await userEvent.click(
      await card.findByRole("button", { name: "Try again to load gyms" }),
    );
    await waitFor(() =>
      expect(wideSearches()).toHaveLength(OVERPASS_SERVERS.length * 2),
    );
    expect(await card.findByText("Couldn't load gyms")).toBeInTheDocument();
  });

  it("treats a timeout sent as a 200 with no places as a failure", async () => {
    setPlaces([shop("Aldi", 0.5)], {
      wide: () =>
        HttpResponse.json({
          elements: [],
          remark: 'runtime error: Query timed out in "query" at line 4',
        }),
    });
    const card = await showCard();

    expect(await card.findByText("Couldn't load gyms")).toBeInTheDocument();
    expect(card.queryByText("None within 5 km")).not.toBeInTheDocument();
  });
});

describe("Mobile rows", () => {
  it("open to the next three closest and the count, one at a time", async () => {
    setPlaces(plenty);
    const user = userEvent.setup();
    const card = await showCard();
    const shops = row(card, "Supermarket Aldi 500 m");
    const gyms = row(card, "Gym Gym Beasts 600 m");
    expect(shops).toHaveAttribute("aria-expanded", "false");
    expect(card.getByText("Tesco Express")).not.toBeVisible();

    await user.click(shops);
    expect(shops).toHaveAttribute("aria-expanded", "true");
    const visible = card.getAllByRole("listitem").map((li) => li.textContent);
    expect(visible).toEqual([
      "Tesco Express 600 m",
      "Lidl 700 m",
      "Asda 800 m",
    ]);
    expect(card.queryByText("Iceland")).not.toBeInTheDocument();
    expect(card.getByText("5 supermarkets within 1 km")).toBeVisible();

    await user.click(gyms);
    expect(gyms).toHaveAttribute("aria-expanded", "true");
    expect(shops).toHaveAttribute("aria-expanded", "false");
    expect(card.getByText("Tesco Express")).not.toBeVisible();
    expect(card.getByText("2 gyms within 1 km")).toBeVisible();

    await user.click(gyms);
    expect(gyms).toHaveAttribute("aria-expanded", "false");
    expect(card.getByText("PureGym")).not.toBeVisible();
  });

  it("is a plain row, with no wider search, when there's only one place", async () => {
    setPlaces([...plenty.slice(0, 5), gym("Only Gym", 0.6), gym("Far Gym", 2)]);
    const card = await showCard();

    expect(
      card.getByRole("heading", { name: "Gym Only Gym 600 m" }),
    ).toBeInTheDocument();
    expect(card.getAllByRole("button")).toHaveLength(1); // supermarkets
    expect(wideSearches()).toEqual([]);
  });
});

describe("Desktop tiles", () => {
  it("searches further out for a second closest when there's only one", async () => {
    const gate = deferred();
    setPlaces([...plenty.slice(0, 5), gym("Only Gym", 0.6), gym("Far Gym", 2)], {
      wide: () => gate.promise,
    });
    const card = await showCard("desktop");

    expect(card.getByText("Only Gym")).toBeInTheDocument();
    expect(card.getByText("Searching further out…")).toBeInTheDocument();

    gate.release();
    expect(await card.findByText("Far Gym")).toBeInTheDocument();
    expect(card.getByText("Only Gym")).toBeInTheDocument();
    expect(card.getByText("1")).toBeInTheDocument(); // still 1 within 1 km
    expect(wideSearches()).toEqual([{ km: 5, types: ["gyms"] }]);
  });

  it("keeps the one it has when that search fails", async () => {
    let failing = true;
    setPlaces([...plenty.slice(0, 5), gym("Only Gym", 0.6), gym("Far Gym", 2)], {
      wide: () => (failing ? serverError() : undefined),
    });
    const card = await showCard("desktop");

    expect(
      await card.findByText("Couldn't load more gyms"),
    ).toBeInTheDocument();
    expect(card.getByText("Only Gym")).toBeInTheDocument();

    failing = false;
    await userEvent.click(row(card, "Try again to load gyms"));
    expect(await card.findByText("Far Gym")).toBeInTheDocument();
  });

  it("shows the searching, none found and failed states", async () => {
    const gate = deferred();
    let failing = true;
    setPlaces([shop("Aldi", 0.5), shop("Lidl", 0.6)], {
      wide: async () => {
        await gate.promise;
        if (failing) return serverError();
      },
    });
    const card = await showCard("desktop");
    expect(card.getByText("Searching further out…")).toBeInTheDocument();

    gate.release();
    expect(await card.findByText("Couldn't load gyms")).toBeInTheDocument();

    failing = false;
    await userEvent.click(row(card, "Try again to load gyms"));
    expect(await card.findByText("None within 5 km")).toBeInTheDocument();
  });

  it("searches when the layout changes to desktop, and keeps the results", async () => {
    setPlaces([...plenty.slice(0, 5), gym("Only Gym", 0.6), gym("Far Gym", 2)]);
    const card = await showCard("mobile");
    expect(wideSearches()).toEqual([]);

    setLayout("desktop");
    expect(await card.findByText("Far Gym")).toBeInTheDocument();

    setLayout("mobile");
    setLayout("desktop");
    expect(card.getByText("Far Gym")).toBeInTheDocument();
    expect(wideSearches()).toEqual([{ km: 5, types: ["gyms"] }]);
  });
});

describe("Score", () => {
  it("doesn't change when places are found further out", async () => {
    const gate = deferred();
    setPlaces(
      [shop("Far Shop", 2), shop("Shop 2", 2), shop("Shop 3", 2), gym("Far Gym", 2)],
      { wide: () => gate.promise },
    );
    const card = await showCard();
    const scoreCard = within(
      screen.getByRole("region", { name: "Homesworth score" }),
    );
    const score = () =>
      scoreCard.getByText(/^\d+\.\d out of 10$/, { ignore: "dialog *" })
        .textContent;
    const before = score();

    gate.release();
    expect(await card.findByText("Far Shop")).toBeInTheDocument();
    expect(score()).toBe(before);
  });
});
