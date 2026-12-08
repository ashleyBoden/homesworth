import { join } from "node:path";
import { test, expect } from "@playwright/test";

// For every page, at each viewport in playwright.config.js:
//  - saves a full-page screenshot to test-results/mobile-screens/<viewport>/
//  - fails if the page scrolls horizontally
//  - fails if any button or link is smaller than 44px
//  - fails if any input's text is under 16px
//
// Results needs live APIs. It runs against the same server as the other pages
// unless RESULTS_BASE_URL is set (e.g. the Vercel preview for the branch).

const MIN_TARGET = 44;
const MIN_INPUT_FONT = 16;

async function checkPage(page, testInfo, name) {
  await page.evaluate(() => document.fonts.ready);
  // Let entrance animations finish so sizes are final.
  await page.waitForTimeout(800);

  const shot = join(testInfo.project.outputDir, "mobile-screens", testInfo.project.name, `${name}.png`);
  await page.screenshot({ path: shot, fullPage: true });
  await testInfo.attach(`${name} screenshot`, { path: shot, contentType: "image/png" });

  const report = await page.evaluate(
    ({ MIN_TARGET, MIN_INPUT_FONT }) => {
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !el.closest("[hidden], dialog:not([open])");
      };
      const describe = (el) => {
        const text = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ");
        return `<${el.tagName.toLowerCase()}> "${text.slice(0, 40)}"`;
      };

      // body has overflow-x: hidden, so compare widths rather than scroll position.
      const doc = document.documentElement;
      const overflow = doc.scrollWidth - doc.clientWidth;

      const targets = [
        ...document.querySelectorAll(
          'a[href], button, [role="button"], [role="radio"], [role="switch"], [role="tab"], [role="checkbox"], summary, select'
        ),
      ]
        .filter(visible)
        // Links inside running text are exempt (WCAG 2.5.8).
        .filter((el) => !(el.tagName === "A" && getComputedStyle(el).display === "inline"))
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width < MIN_TARGET - 0.5 || r.height < MIN_TARGET - 0.5)
        .map(({ el, r }) => `${describe(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);

      const inputs = [...document.querySelectorAll("input, textarea, select")]
        .filter((el) => !["hidden", "checkbox", "radio", "range"].includes(el.type))
        .filter(visible)
        .map((el) => ({ el, size: parseFloat(getComputedStyle(el).fontSize) }))
        .filter(({ size }) => size < MIN_INPUT_FONT)
        .map(({ el, size }) => `${describe(el)} ${size}px`);

      return { overflow, targets, inputs };
    },
    { MIN_TARGET, MIN_INPUT_FONT }
  );

  expect.soft(report.overflow, `${name}: page scrolls horizontally by ${report.overflow}px`).toBeLessThanOrEqual(0);
  expect.soft(report.targets, `${name}: tap targets under ${MIN_TARGET}px`).toEqual([]);
  expect.soft(report.inputs, `${name}: input text under ${MIN_INPUT_FONT}px`).toEqual([]);
}

const STATIC_PAGES = [
  { name: "home", path: "/" },
  { name: "criteria", path: "/criteria" },
  { name: "how-it-works", path: "/howitworks" },
];

for (const { name, path } of STATIC_PAGES) {
  test(name, async ({ page }, testInfo) => {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await checkPage(page, testInfo, name);
  });
}

// Results reads the postcode from router state, so search from Home.
async function openResults(page, baseURL) {
  const origin = process.env.RESULTS_BASE_URL ?? baseURL;
  const postcode = process.env.RESULTS_POSTCODE ?? "NG6 8JU";
  await page.goto(new URL("/", origin).href);
  await page.getByRole("button", { name: "Search with defaults" }).click();
  const input = page.getByPlaceholder("Enter a postcode");
  await input.fill(postcode);
  await input.press("Enter");
  await expect(page.locator("h1", { hasText: postcode })).toBeVisible({ timeout: 60_000 });
  return postcode;
}

test("results", async ({ page, baseURL }, testInfo) => {
  test.setTimeout(90_000);
  await openResults(page, baseURL);
  await checkPage(page, testInfo, "results");
});

// ── Results: mobile layout ──────────────────────────────────────────────────
// Live APIs, so this checks structure rather than exact places.

test.describe("results – layout", () => {
  test.setTimeout(90_000);

  test("title row, compact score card, closest only, recent sales", async ({ page, baseURL }, testInfo) => {
    const postcode = await openResults(page, baseURL);

    // Back arrow, then the postcode with the area name on one line.
    await expect(page.getByRole("main").getByRole("link", { name: "New search" })).toBeVisible();
    const title = await page.locator("h1").evaluate((h1) => {
      const [code, area] = h1.children;
      const a = getComputedStyle(area);
      return {
        code: code.textContent,
        areaHeight: area.getBoundingClientRect().height,
        lineHeight: parseFloat(a.lineHeight),
        whiteSpace: a.whiteSpace,
        textOverflow: a.textOverflow,
        h1Right: h1.getBoundingClientRect().right,
        viewport: document.documentElement.clientWidth,
      };
    });
    expect(title.code).toBe(postcode);
    expect(title.areaHeight).toBeLessThanOrEqual(title.lineHeight + 4);
    expect(title.whiteSpace).toBe("nowrap");
    expect(title.textOverflow).toBe("ellipsis");
    expect(title.h1Right).toBeLessThanOrEqual(title.viewport);

    // Score card: 112px ring and the summary line; breakdown starts closed.
    const score = page.locator("section", { has: page.getByRole("heading", { name: "Homesworth score" }) });
    const ring = await score.locator("svg").first().boundingBox();
    expect(Math.round(ring.width)).toBe(112);
    await expect(score.getByText("Based on your weightings.")).toBeVisible();
    const breakdownToggle = score.getByRole("button", { name: "See breakdown" });
    const breakdown = score.getByRole("list", { name: "Score breakdown" });
    await expect(breakdownToggle).toHaveAttribute("aria-expanded", "false");
    await expect(breakdown).toBeHidden();
    await breakdownToggle.tap();
    await expect(breakdownToggle).toHaveAttribute("aria-expanded", "true");
    await expect(breakdown.getByRole("listitem")).toHaveCount(6);

    // Recent sales collapsed by default (when there are any).
    const salesToggle = page.getByRole("button", { name: "Recent sales" });
    if (await salesToggle.count()) {
      await expect(salesToggle).toHaveAttribute("aria-expanded", "false");
      await salesToggle.tap();
      await expect(salesToggle).toHaveAttribute("aria-expanded", "true");
      const salesId = await salesToggle.getAttribute("aria-controls");
      await expect(page.locator(`[id="${salesId}"]`).getByRole("listitem").first()).toBeVisible();
    }

    // Closest only: no second-closest places anywhere.
    await expect(page.getByText("Second closest")).toHaveCount(0);
    const schools = page.locator("section", { has: page.getByRole("heading", { name: "Schools" }) });
    for (const tab of await schools.getByRole("tab").all()) {
      await tab.tap();
      expect(await schools.getByRole("tabpanel").getByRole("listitem").count()).toBeLessThanOrEqual(1);
    }
    const amenities = page.locator("section", { has: page.getByRole("heading", { name: "Nearby amenities" }) });
    for (const name of ["Supermarkets", "Gyms"]) {
      // The heading row's parent holds the count and the closest place.
      const block = amenities.getByRole("heading", { name, level: 3 }).locator("xpath=../..");
      expect(await block.getByRole("listitem").count()).toBeLessThanOrEqual(1);
      await expect(block.getByText(/within 1 km|Couldn't load/)).toBeVisible();
    }

    await checkPage(page, testInfo, "results-expanded");
  });

  test("desktop keeps the full layout", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openResults(page, baseURL);
    // The nav has its own "New search" link on desktop; the back arrow is in main.
    await expect(page.getByRole("main").getByRole("link", { name: "New search" })).toHaveCount(0);
    const score = page.locator("section", { has: page.getByRole("heading", { name: "Homesworth score" }) });
    const ring = await score.locator("svg").first().boundingBox();
    expect(Math.round(ring.width)).toBe(200);
    await expect(score.getByRole("list", { name: "Score breakdown" })).toBeVisible();
    await expect(score.getByRole("button", { name: "See breakdown" })).toHaveCount(0);
    // Recent sales stay listed on desktop (when Land Registry answered).
    if (await page.getByText("Median sold price").count()) {
      await expect(page.getByRole("heading", { name: "Recent sales" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Recent sales" })).toHaveCount(0);
    }
  });
});

// ── Home: search bar ────────────────────────────────────────────────────────
// Suggestions are mocked so the layout is the same on every run.

const SUGGESTIONS = ["NG6 8JA", "NG6 8JB", "NG6 8JD"];
const FULL_POSTCODE = "NG6 8JA"; // a complete postcode: the list goes away
const UNKNOWN_POSTCODE = "ZZ9 9ZZ"; // postcodes.io answers `result: null`

// Answers like postcodes.io: the postcodes that start with the query.
async function mockSuggestions(page) {
  const norm = (s) => s.toUpperCase().replace(/\s/g, "");
  await page.route("https://api.postcodes.io/postcodes/*/autocomplete", (route) => {
    const query = decodeURIComponent(new URL(route.request().url()).pathname.split("/")[2]);
    const result = SUGGESTIONS.filter((p) => norm(p).startsWith(norm(query)));
    return route.fulfill({ json: { status: 200, result: result.length ? result : null } });
  });
}

async function openHomeSearch(page) {
  await mockSuggestions(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Search with defaults" }).tap();
  const input = page.getByRole("combobox", { name: "Postcode" });
  await expect(input).toBeFocused();
  // The history entry is pushed in a router transition, just after the tap.
  await expect.poll(() => page.evaluate(() => history.state?.usr?.searchOpen)).toBe(true);
  return input;
}

// Roughly the on-screen keyboard (with its suggestion strip) for each size.
function keyboardHeight(page) {
  const { width, height } = page.viewportSize();
  if (height < 700) return 260; // iPhone SE
  if (width >= 400) return 300; // Android (Pixel 7 class)
  return 336; // iPhone 12–15
}

// Headless browsers have no on-screen keyboard, so fake one the way a phone
// reports it: the visual viewport gets shorter and fires "resize".
async function showKeyboard(page, keyboardHeight) {
  await page.evaluate((kb) => {
    const vv = window.visualViewport;
    const height = document.documentElement.clientHeight - kb;
    Object.defineProperty(vv, "height", { configurable: true, get: () => height });
    vv.dispatchEvent(new Event("resize"));
  }, keyboardHeight);
}

// Wait for the debounced suggestions request to answer, then a couple of frames.
async function settle(page) {
  await page.waitForTimeout(500);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

// Where the search block (bar + suggestions + the "Using default weightings"
// line) is, relative to the visible area.
async function blockPosition(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return page.evaluate(() => {
    const vv = window.visualViewport;
    const block = document.querySelector("[role=combobox]").closest("form").parentElement;
    const r = block.getBoundingClientRect();
    return {
      top: r.top,
      bottom: r.bottom,
      docBottom: r.bottom + window.scrollY,
      visibleBottom: vv.height,
      scrollY: window.scrollY,
      inset: document.documentElement.style.getPropertyValue("--keyboard-inset"),
    };
  });
}

const GAP = 12; // gap the hook leaves above the keyboard
const TOLERANCE = 16; // the hook leaves the block alone this close to the keyboard

// Never covered by the keyboard, never cut off at the top, and no further from
// the keyboard than the tolerance unless the page is already at the top (it
// fits without scrolling).
async function expectAligned(page, label) {
  const pos = await blockPosition(page);
  const gap = pos.visibleBottom - pos.bottom;
  expect(gap, `${label}: bottom is hidden behind the keyboard`).toBeGreaterThanOrEqual(-0.5);
  expect(pos.top, `${label}: top is scrolled off screen`).toBeGreaterThanOrEqual(0);
  if (pos.scrollY > 0) {
    expect(gap, `${label}: ${Math.round(gap)}px above the keyboard, scrolled further than needed`).toBeLessThanOrEqual(TOLERANCE + 0.5);
  }
  return pos;
}

// Records our scrolls (window.scrollBy) and every scroll position, so a state
// change can be checked for bouncing.
async function trackScrolling(page) {
  await page.evaluate(() => {
    window.__scrolls = { calls: 0, ys: [] };
    const scrollBy = window.scrollBy;
    window.scrollBy = function (...args) {
      window.__scrolls.calls++;
      return scrollBy.apply(this, args);
    };
    addEventListener("scroll", () => window.__scrolls.ys.push(Math.round(window.scrollY)));
  });
}

// Runs `act`, lets everything settle, and checks the page moved at most once,
// in one direction: no chain of adjustments, no bouncing.
async function expectOneMovement(page, label, act) {
  await page.evaluate(() => {
    window.__scrolls.calls = 0;
    window.__scrolls.ys = [];
  });
  await act();
  await settle(page);
  await page.waitForTimeout(200); // longer than the hook's settle window
  const { calls, ys } = await page.evaluate(() => window.__scrolls);
  let runs = 0;
  let dir = 0;
  for (let i = 1; i < ys.length; i++) {
    const d = Math.sign(ys[i] - ys[i - 1]);
    if (d && d !== dir) {
      runs++;
      dir = d;
    }
  }
  expect(calls, `${label}: scrolled ${calls} times`).toBeLessThanOrEqual(1);
  expect(runs, `${label}: page moved back and forth (${ys.join(" → ")})`).toBeLessThanOrEqual(1);
  return expectAligned(page, label);
}

test.describe("home – search", () => {
  test("search open: screenshot and checks", async ({ page }, testInfo) => {
    const input = await openHomeSearch(page);
    await input.fill("NG6");
    await expect(page.getByRole("listbox", { name: "Postcode suggestions" })).toBeVisible();
    await expect(page.getByRole("option")).toHaveCount(3);
    await checkPage(page, testInfo, "home-search");
  });

  test("search bar and hint sit just above the keyboard in every state, moving at most once", async ({ page }, testInfo) => {
    const input = await openHomeSearch(page);
    await showKeyboard(page, keyboardHeight(page));
    await settle(page);
    await expectAligned(page, "empty");
    await trackScrolling(page);
    const options = page.getByRole("option");

    await expectOneMovement(page, "typing, too short for suggestions", () => input.pressSequentially("N"));

    const withSuggestions = await expectOneMovement(page, "suggestions showing", async () => {
      await input.pressSequentially("G6");
      await expect(options).toHaveCount(3);
    });
    // The suggestions are the tallest case, so this one must actually scroll.
    expect(withSuggestions.scrollY).toBeGreaterThan(0);

    const shot = join(testInfo.project.outputDir, "mobile-screens", testInfo.project.name, "home-search-keyboard.png");
    await page.screenshot({ path: shot });
    await testInfo.attach("home-search-keyboard screenshot", { path: shot, contentType: "image/png" });

    await expectOneMovement(page, "typing on with suggestions", () => input.pressSequentially(" 8J"));

    await expectOneMovement(page, "complete postcode, no suggestions", async () => {
      await input.pressSequentially("A");
      await expect(options).toHaveCount(0);
    });

    await expectOneMovement(page, "after deleting a character", async () => {
      await input.press("Backspace");
      await expect(options).toHaveCount(3);
    });

    await expectOneMovement(page, "unknown postcode, no suggestions", async () => {
      await input.fill(UNKNOWN_POSTCODE);
      await settle(page);
      await expect(options).toHaveCount(0);
    });

    await expectOneMovement(page, "deleting back to suggestions", async () => {
      await input.fill("NG6");
      await expect(options).toHaveCount(3);
    });

    await expectOneMovement(page, "after picking a suggestion", async () => {
      await options.first().tap();
      await expect(input).toHaveValue(FULL_POSTCODE);
      await expect(options).toHaveCount(0);
    });
    await expect(input).toBeFocused();
  });

  // The browser scrolls by itself too (iOS reveals the caret, with an
  // animation). The hook must not react to that, or the two fight.
  test("doesn't fight the browser's own scrolling", async ({ page }) => {
    const input = await openHomeSearch(page);
    await showKeyboard(page, keyboardHeight(page));
    await input.fill("NG6");
    await expect(page.getByRole("option")).toHaveCount(3);
    await settle(page);
    await trackScrolling(page);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    await page.waitForTimeout(800);
    const { calls, ys } = await page.evaluate(() => window.__scrolls);
    expect(calls, "the hook scrolled during the browser's scroll").toBe(0);
    expect(ys.at(-1)).toBe(0);
  });

  test("panning the visual viewport keeps the room for the keyboard", async ({ page }) => {
    const input = await openHomeSearch(page);
    const kb = keyboardHeight(page);
    await showKeyboard(page, kb);
    await input.fill(FULL_POSTCODE);
    await settle(page);
    expect((await blockPosition(page)).inset).toBe(`${kb}px`);

    await page.evaluate((kb) => {
      const vv = window.visualViewport;
      Object.defineProperty(vv, "offsetTop", { configurable: true, get: () => kb });
      vv.dispatchEvent(new Event("scroll"));
      vv.dispatchEvent(new Event("resize"));
    }, kb);
    expect((await blockPosition(page)).inset, "keyboard room was dropped while panned").toBe(`${kb}px`);
  });

  test("tapping elsewhere dismisses the keyboard but keeps the search bar", async ({ page }) => {
    const input = await openHomeSearch(page);
    await page.locator("h1").tap();
    await expect(input).not.toBeFocused();
    await expect(input).toBeVisible();
    await expect(page.getByRole("button", { name: "Search with defaults" })).toHaveCount(0);
  });

  test("back gesture returns to the two buttons", async ({ page }) => {
    const input = await openHomeSearch(page);
    await page.goBack();
    await expect(page.getByRole("button", { name: "Search with defaults" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Set your criteria" })).toBeVisible();
    await expect(input).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe("/");
  });

  test("“set your own criteria instead” steps back to the buttons", async ({ page }) => {
    await openHomeSearch(page);
    await page.getByRole("button", { name: "set your own criteria instead" }).tap();
    await expect(page.getByRole("button", { name: "Search with defaults" })).toBeFocused();
    // It stepped back off the search entry rather than pushing another one,
    // so the forward entry is the search and Back now leaves Home.
    expect(await page.evaluate(() => history.state?.usr?.searchOpen)).toBeFalsy();
    await page.goForward();
    await expect(page.getByRole("combobox", { name: "Postcode" })).toBeVisible();
  });
});

// ── Criteria: bottom bar, summary panel, search ─────────────────────────────

async function openCriteria(page) {
  await mockSuggestions(page);
  await page.goto("/criteria");
  await expect(page.locator("h1", { hasText: "Set your criteria" })).toBeVisible();
}

const summaryButton = (page) => page.getByRole("button", { name: "Summary" });
const summaryPanel = (page) => page.getByRole("dialog", { name: "Your score will focus on" });
const searchButton = (page) => page.getByRole("button", { name: /^Search/ });

async function openCriteriaSearch(page) {
  await searchButton(page).tap();
  const input = page.getByRole("combobox", { name: "Postcode" });
  await expect(input).toBeFocused();
  return input;
}

test.describe("criteria – mobile", () => {
  test("bottom bar never covers the last item", async ({ page }) => {
    await openCriteria(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const reset = await page.getByRole("button", { name: "Reset to defaults" }).boundingBox();
    const bar = await summaryButton(page).evaluate((el) => el.parentElement.getBoundingClientRect().top);
    expect(reset.y + reset.height).toBeLessThanOrEqual(bar);
  });

  test("summary panel: opens, locks the page, screenshot and checks", async ({ page }, testInfo) => {
    await openCriteria(page);
    await page.evaluate(() => window.scrollTo(0, 120));
    const before = await page.evaluate(() => window.scrollY);

    await summaryButton(page).tap();
    await expect(summaryPanel(page)).toBeVisible();
    await expect(summaryButton(page)).toHaveAttribute("aria-expanded", "true");
    await expect(summaryPanel(page).getByRole("heading", { name: "Matters most" })).toBeVisible();

    // The page behind doesn't scroll and can't be reached.
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => document.getElementById("root").inert)).toBe(true);
    expect(await page.evaluate(() => document.body.style.position)).toBe("fixed");

    await checkPage(page, testInfo, "criteria-summary");

    // Closing puts the page back where it was.
    await summaryButton(page).tap();
    await expect(summaryPanel(page)).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });

  test("summary panel closes on the dimmed page and the back gesture", async ({ page }) => {
    await openCriteria(page);

    await summaryButton(page).tap();
    await expect(summaryPanel(page)).toBeVisible();
    await page.mouse.click(20, 20); // the dimmed page above the panel
    await expect(summaryPanel(page)).toHaveCount(0);
    await expect(summaryButton(page)).toHaveAttribute("aria-expanded", "false");

    await summaryButton(page).tap();
    await expect(summaryPanel(page)).toBeVisible();
    await page.goBack();
    await expect(summaryPanel(page)).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe("/criteria");
  });

  test("all levels Off: everything is counted equally", async ({ page }) => {
    await openCriteria(page);
    for (const group of await page.getByRole("radiogroup").all()) {
      await group.getByRole("radio", { name: "Off" }).tap();
    }
    await summaryButton(page).tap();
    const panel = summaryPanel(page);
    await expect(panel.getByRole("heading", { name: "Counted equally" })).toBeVisible();
    await expect(panel.getByRole("listitem")).toHaveCount(6);
    await expect(panel.getByText("17%")).toHaveCount(6);
    await expect(panel.getByText("Nothing is turned on")).toBeVisible();
  });

  test("search: suggestions open upwards, just above the keyboard", async ({ page }, testInfo) => {
    await openCriteria(page);
    const input = await openCriteriaSearch(page);
    await expect(summaryButton(page)).toHaveCount(0); // the bar makes way

    await showKeyboard(page, keyboardHeight(page));
    await input.fill("NG6");
    await expect(page.getByRole("option")).toHaveCount(3);

    const pos = await page.evaluate(() => {
      const input = document.querySelector("[role=combobox]");
      const card = input.closest("form > div");
      const layer = card.closest("form").parentElement;
      const list = document.querySelector("[role=listbox]");
      return {
        listBottom: list.getBoundingClientRect().bottom,
        inputTop: input.getBoundingClientRect().top,
        cardTop: card.getBoundingClientRect().top,
        layerBottom: layer.getBoundingClientRect().bottom,
        visibleBottom: window.visualViewport.height,
      };
    });
    expect(pos.listBottom, "suggestions should sit above the input").toBeLessThanOrEqual(pos.inputTop);
    expect(pos.cardTop).toBeGreaterThanOrEqual(0);
    expect(pos.layerBottom).toBeLessThanOrEqual(pos.visibleBottom + 0.5);
    expect(pos.visibleBottom - pos.layerBottom).toBeLessThanOrEqual(GAP + 1);

    const shot = join(testInfo.project.outputDir, "mobile-screens", testInfo.project.name, "criteria-search-keyboard.png");
    await page.screenshot({ path: shot });
    await testInfo.attach("criteria-search-keyboard screenshot", { path: shot, contentType: "image/png" });
  });

  test("search: stays just above the keyboard in every state", async ({ page }) => {
    await openCriteria(page);
    const input = await openCriteriaSearch(page);
    await showKeyboard(page, keyboardHeight(page));
    const options = page.getByRole("option");

    const expectAboveKeyboard = async (label) => {
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const pos = await page.evaluate(() => {
        const card = document.querySelector("[role=combobox]").closest("form > div");
        const layer = card.closest("form").parentElement;
        return {
          cardTop: card.getBoundingClientRect().top,
          layerBottom: layer.getBoundingClientRect().bottom,
          visibleBottom: window.visualViewport.height,
        };
      });
      expect(pos.cardTop, `${label}: top is off screen`).toBeGreaterThanOrEqual(0);
      expect(pos.layerBottom, `${label}: hidden behind the keyboard`).toBeLessThanOrEqual(pos.visibleBottom + 0.5);
      expect(pos.visibleBottom - pos.layerBottom, `${label}: not next to the keyboard`).toBeLessThanOrEqual(GAP + 1);
    };

    await expectAboveKeyboard("empty");
    await input.fill("NG6");
    await expect(options).toHaveCount(3);
    await expectAboveKeyboard("suggestions showing");
    await input.fill(FULL_POSTCODE);
    await expect(options).toHaveCount(0);
    await expectAboveKeyboard("complete postcode, no suggestions");
    await input.press("Backspace");
    await expect(options).toHaveCount(3);
    await expectAboveKeyboard("after deleting a character");
    await input.fill(UNKNOWN_POSTCODE);
    await settle(page);
    await expectAboveKeyboard("unknown postcode, no suggestions");
    await input.fill("NG6");
    await expect(options).toHaveCount(3);
    await options.first().tap();
    await expect(input).toHaveValue(FULL_POSTCODE);
    await expectAboveKeyboard("after picking a suggestion");
  });

  test("search: tapping outside closes it and keeps the text", async ({ page }) => {
    await openCriteria(page);
    let input = await openCriteriaSearch(page);
    await input.fill("NG6 8J");

    await page.mouse.click(20, 20); // the veil over the page
    await expect(input).toHaveCount(0);
    await expect(searchButton(page)).toHaveText("Search NG6 8J");

    await expect(searchButton(page)).toBeFocused();

    input = await openCriteriaSearch(page);
    await expect(input).toHaveValue("NG6 8J");
    // There's no separate close link: only the search bar sits over the veil.
    await expect(page.getByRole("button", { name: "Back to my criteria" })).toHaveCount(0);
  });

  test("search: back gesture closes it and stays on Criteria", async ({ page }) => {
    await openCriteria(page);
    const input = await openCriteriaSearch(page);
    await page.goBack();
    await expect(input).toHaveCount(0);
    await expect(summaryButton(page)).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/criteria");
  });

  test("desktop keeps the summary card and has no bottom bar", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openCriteria(page);
    await expect(page.getByRole("button", { name: "Search with these weights" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your score will focus on" })).toBeVisible();
    await expect(summaryButton(page)).toHaveCount(0);
  });
});
