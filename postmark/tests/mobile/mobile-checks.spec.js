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

    // Closest only: no "Second closest" labels anywhere.
    await expect(page.getByText("Second closest")).toHaveCount(0);
    const schools = page.locator("section", { has: page.getByRole("heading", { name: "Schools" }) });
    for (const tab of await schools.getByRole("tab").all()) {
      await tab.tap();
      expect(await schools.getByRole("tabpanel").getByRole("listitem").count()).toBeLessThanOrEqual(1);
    }
    const amenities = page.locator("section", { has: page.getByRole("heading", { name: "Nearby amenities" }) });
    // Amenities: one row per type. Rows with more places open one at a time to
    // show up to three more and the count; the rest have no button to open.
    await expect(amenities.getByRole("heading", { level: 3 })).toHaveCount(2);
    const rows = amenities.locator("button[aria-expanded]");
    for (const row of await rows.all()) {
      await expect(row).toHaveAttribute("aria-expanded", "false");
      await row.tap();
      await expect(row).toHaveAttribute("aria-expanded", "true");
      await expect(amenities.locator('button[aria-expanded="true"]')).toHaveCount(1);
      const more = await amenities.getByRole("listitem").count();
      expect(more).toBeGreaterThanOrEqual(1);
      expect(more).toBeLessThanOrEqual(3);
      // Only the open row's count shows; the other one is hidden.
      await expect(amenities.getByText(/within 1 km$/).filter({ visible: true })).toHaveCount(1);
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

  // Price trend chart: end-of-line labels instead of a key; the buttons under
  // it highlight one line (others fade), and tapping again shows all.
  test("price chart: end labels and highlight", async ({ page, baseURL }) => {
    await openResults(page, baseURL);
    const prices = page.locator("section", { has: page.getByRole("heading", { name: "House prices" }) });
    const chart = prices.getByRole("img", { name: /^Median price by property type/ });
    // Results render once everything has loaded, so the card is final here.
    // Land Registry sometimes fails under load (the card says so): skip then.
    test.skip(!(await chart.count()), "No trend chart (Land Registry failed, or too few sales)");

    // One label per plotted type, shown once the lines have drawn, and the
    // chart's accessible name lists the same end values.
    const labels = chart.locator("text tspan[font-weight]");
    await expect(labels.first()).toBeVisible({ timeout: 5000 });
    const lineCount = await chart.locator(".recharts-line").count();
    await expect(labels).toHaveCount(lineCount);
    for (const label of await chart.locator("text:has(tspan[font-weight])").allTextContents()) {
      expect(label).toMatch(/^(Detached|Semi|Terraced|Flat) £\d+(k|\.\dm)$/);
    }

    const buttons = prices.getByRole("group", { name: "Highlight a property type" }).getByRole("button");
    if (lineCount < 2) {
      await expect(buttons).toHaveCount(0);
      return;
    }
    await expect(buttons).toHaveCount(lineCount);
    const opacities = () =>
      chart.locator(".recharts-line").evaluateAll((lines) => lines.map((l) => Number(getComputedStyle(l).opacity)));

    const first = buttons.first();
    await first.tap();
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await opacities()).filter((o) => o < 0.5).length).toBe(lineCount - 1);
    // Highlighting doesn't redraw the lines, so the labels stay.
    await expect(labels).toHaveCount(lineCount);

    await first.tap();
    await expect(first).toHaveAttribute("aria-pressed", "false");
    await expect.poll(async () => (await opacities()).every((o) => o === 1)).toBe(true);
  });
});

// ── Results: bottom bar + adjust panel ──────────────────────────────────────

const adjustButton = (page) => page.getByRole("button", { name: "Adjust weightings" });
const adjustPanel = (page) => page.getByRole("dialog", { name: "Adjust weightings" });
const scorePill = (page) => page.getByTestId("score-pill");
const ringNumber = (page) =>
  page
    .locator("section", { has: page.getByRole("heading", { name: "Homesworth score" }) })
    .locator('p[aria-hidden="true"] span')
    .first();

// The real score, as the score card gives it to screen readers ("6.9 out of
// 10"), while the ring and pill numbers are still counting towards it.
const finalScore = async (page) => {
  const text = await page
    .locator("section", { has: page.getByRole("heading", { name: "Homesworth score" }) })
    .locator('p:not([aria-hidden="true"])', { hasText: /out of 10|No score/ })
    .first()
    .textContent();
  return text.match(/^\d+\.\d/)?.[0] ?? "–";
};

// The pill and the ring tween in step, so they agree mid-count too: wait
// until both have landed on the real score, and return it.
async function expectScoresAgree(page) {
  const target = await finalScore(page);
  await expect
    .poll(async () => {
      const [pill, ring] = await Promise.all([scorePill(page).textContent(), ringNumber(page).textContent()]);
      return `pill ${pill}, ring ${ring}`;
    })
    .toBe(`pill ${target}, ring ${target}`);
  return target;
}

test.describe("results – adjust panel", () => {
  test.setTimeout(90_000);

  test("bar never covers the last card; pill matches the ring", async ({ page, baseURL }) => {
    await openResults(page, baseURL);
    await expect(adjustButton(page)).toBeVisible();
    await expect(adjustButton(page)).toHaveAttribute("aria-expanded", "false");
    // The score card no longer has its own Adjust button on mobile.
    expect(await adjustButton(page).count()).toBe(1);
    await expectScoresAgree(page);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = await page.locator("main section").last().boundingBox();
    const barTop = await adjustButton(page).evaluate((el) => el.parentElement.getBoundingClientRect().top);
    expect(last.y + last.height).toBeLessThanOrEqual(barTop);
  });

  test("panel: opens, locks the page, levels update the score, reset", async ({ page, baseURL }, testInfo) => {
    await openResults(page, baseURL);
    const original = await expectScoresAgree(page);
    await page.evaluate(() => window.scrollTo(0, 300));
    const before = await page.evaluate(() => window.scrollY);

    await adjustButton(page).tap();
    const panel = adjustPanel(page);
    await expect(panel).toBeVisible();
    await expect(adjustButton(page)).toHaveAttribute("aria-expanded", "true");
    await expect(panel.getByRole("radiogroup")).toHaveCount(6);
    await expect(panel.getByText("Your score updates as you go.")).toBeVisible();

    // The page behind doesn't scroll and can't be reached.
    expect(await page.evaluate(() => document.getElementById("root").inert)).toBe(true);
    expect(await page.evaluate(() => document.body.style.position)).toBe("fixed");

    await checkPage(page, testInfo, "results-adjust");

    // Every level Off but House prices: the score becomes the House prices
    // score, and the pill, ring and announcement all agree.
    const prices = panel.getByRole("radiogroup", { name: "House prices" });
    for (const group of await panel.getByRole("radiogroup").all()) {
      await group.getByRole("radio", { name: "Off" }).tap();
    }
    await prices.getByRole("radio", { name: "Top" }).tap();
    await expect(prices.getByRole("radio", { name: "Top" })).toHaveAttribute("aria-checked", "true");
    const changed = await expectScoresAgree(page);
    if (changed !== "–") await expect(panel.getByText(`Score ${changed} out of 10`)).toBeAttached();

    // Arrow keys move between levels.
    await prices.getByRole("radio", { name: "Top" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(prices.getByRole("radio", { name: "High" })).toHaveAttribute("aria-checked", "true");
    await expect(prices.getByRole("radio", { name: "High" })).toBeFocused();

    await panel.getByRole("button", { name: "Reset to defaults" }).tap();
    await expect(prices.getByRole("radio", { name: "High" })).toHaveAttribute("aria-checked", "true");
    await expect(panel.getByRole("radiogroup", { name: "Commute" }).getByRole("radio", { name: "Top" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    expect(await expectScoresAgree(page)).toBe(original);

    // Closing puts the page back where it was.
    await adjustButton(page).tap();
    await expect(panel).toHaveCount(0);
    await expect(adjustButton(page)).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });

  test("panel closes on the dimmed page, Escape and the back gesture", async ({ page, baseURL }) => {
    const postcode = await openResults(page, baseURL);
    const path = new URL(page.url()).pathname;

    await adjustButton(page).tap();
    await expect(adjustPanel(page)).toBeVisible();
    await page.mouse.click(20, 20); // the dimmed page above the panel
    await expect(adjustPanel(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.getElementById("root").inert)).toBe(false);

    await adjustButton(page).tap();
    await expect(adjustPanel(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(adjustPanel(page)).toHaveCount(0);

    await adjustButton(page).tap();
    await expect(adjustPanel(page)).toBeVisible();
    await page.goBack();
    await expect(adjustPanel(page)).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe(path);
    // Still showing the results, not loading them again.
    await expect(page.locator("h1", { hasText: postcode })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Scoring / })).toHaveCount(0);
  });

  test("desktop: no bottom bar, the score card's button opens the drawer", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openResults(page, baseURL);
    await expect(scorePill(page)).toHaveCount(0);
    await adjustButton(page).click();
    await expect(page.getByRole("dialog", { name: "Adjust weightings" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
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

// Records our scrolls (window.scrollBy) and every scroll position.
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

const resetScrolls = (page) => page.evaluate(() => Object.assign(window.__scrolls, { calls: 0, ys: [] }));
const scrolls = (page) => page.evaluate(() => window.__scrolls);

// Wait for the debounced suggestions request to answer, then a couple of frames.
async function settle(page) {
  await page.waitForTimeout(500);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function openHomeSearch(page) {
  await mockSuggestions(page);
  await page.goto("/");
  // Fonts change the height of the text above the bar: let them load first,
  // as they will have by the time someone taps.
  await page.evaluate(() => document.fonts.ready);
  await trackScrolling(page);
  await page.getByRole("button", { name: "Search with defaults" }).tap();
  const input = page.getByRole("combobox", { name: "Postcode" });
  await expect(input).toBeFocused();
  // The history entry is pushed in a router transition, just after the tap.
  await expect.poll(() => page.evaluate(() => history.state?.usr?.searchOpen)).toBe(true);
  await settle(page);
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

// Pretend iOS has panned the visible area down inside the page.
async function panVisualViewport(page, offsetTop) {
  await page.evaluate((offset) => {
    const vv = window.visualViewport;
    Object.defineProperty(vv, "offsetTop", { configurable: true, get: () => offset });
    Object.defineProperty(vv, "pageTop", { configurable: true, get: () => window.scrollY + offset });
  }, offsetTop);
}

const SEARCH_TOP = 96; // where the hook puts the top of the search bar

// The search bar card, relative to the top of the visible screen.
async function barPosition(page) {
  return page.evaluate(() => {
    const input = document.querySelector("[role=combobox]");
    const card = input.closest("form > div");
    const list = document.querySelector("[role=listbox]");
    return {
      top: card.getBoundingClientRect().top - window.visualViewport.offsetTop,
      scrollY: window.scrollY,
      listBelowInput: list ? list.getBoundingClientRect().top >= input.getBoundingClientRect().bottom : null,
    };
  });
}

// Walks every search state, checking after each that nothing moved.
async function expectStaysPut(page, input, start) {
  const options = page.getByRole("option");
  const steps = [
    ["typing, too short for suggestions", () => input.pressSequentially("N")],
    ["suggestions showing", async () => { await input.pressSequentially("G6"); await expect(options).toHaveCount(3); }],
    ["complete postcode, no suggestions", async () => { await input.pressSequentially(" 8JA"); await expect(options).toHaveCount(0); }],
    ["after deleting a character", async () => { await input.press("Backspace"); await expect(options).toHaveCount(3); }],
    ["unknown postcode, no suggestions", async () => { await input.fill(UNKNOWN_POSTCODE); await settle(page); await expect(options).toHaveCount(0); }],
    ["back to suggestions", async () => { await input.fill("NG6"); await expect(options).toHaveCount(3); }],
    ["after picking a suggestion", async () => { await options.first().tap(); await expect(input).toHaveValue(FULL_POSTCODE); }],
  ];
  for (const [label, act] of steps) {
    await act();
    await settle(page);
    const pos = await barPosition(page);
    expect(Math.abs(pos.top - start.top), `${label}: the bar moved from ${start.top} to ${pos.top}`).toBeLessThanOrEqual(0.5);
    expect(pos.scrollY, `${label}: the page scrolled`).toBe(start.scrollY);
    if (pos.listBelowInput !== null) expect(pos.listBelowInput, `${label}: suggestions should open below`).toBe(true);
  }
  expect((await scrolls(page)).calls, "the page was scrolled after focus").toBe(0);
  await expect(input).toBeFocused();
}

test.describe("home – search", () => {
  test("search open: screenshot and checks", async ({ page }, testInfo) => {
    const input = await openHomeSearch(page);
    await input.fill("NG6");
    await expect(page.getByRole("listbox", { name: "Postcode suggestions" })).toBeVisible();
    await expect(page.getByRole("option")).toHaveCount(3);
    await checkPage(page, testInfo, "home-search");
  });

  test("focus scrolls once, putting the bar 96px from the top, with room below", async ({ page }) => {
    await openHomeSearch(page);
    expect((await scrolls(page)).calls, "scrolls on focus").toBe(1);
    const pos = await barPosition(page);
    expect(Math.abs(pos.top - SEARCH_TOP), `bar top is at ${pos.top}px`).toBeLessThanOrEqual(1);

    // A viewport's height of room below the page while the search is open.
    const room = await page.evaluate(() => ({
      padding: parseFloat(getComputedStyle(document.body).paddingBottom),
      viewport: window.innerHeight,
    }));
    expect(room.padding).toBe(room.viewport);
  });

  test("keyboard, suggestions and picking don't move the page", async ({ page }, testInfo) => {
    const input = await openHomeSearch(page);
    const start = await barPosition(page);
    await resetScrolls(page);
    await showKeyboard(page, keyboardHeight(page));
    await settle(page);
    await expectStaysPut(page, input, start);

    await input.fill("NG6");
    await expect(page.getByRole("option")).toHaveCount(3);
    const shot = join(testInfo.project.outputDir, "mobile-screens", testInfo.project.name, "home-search-keyboard.png");
    await page.screenshot({ path: shot });
    await testInfo.attach("home-search-keyboard screenshot", { path: shot, contentType: "image/png" });
  });

  test("focusing again scrolls once more, allowing for iOS panning", async ({ page }) => {
    const input = await openHomeSearch(page);
    await input.evaluate((el) => el.blur());
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await panVisualViewport(page, 40);
    await resetScrolls(page);

    await input.tap();
    await settle(page);
    expect((await scrolls(page)).calls).toBe(1);
    const pos = await barPosition(page);
    expect(Math.abs(pos.top - SEARCH_TOP), `bar top is ${pos.top}px below the visible top`).toBeLessThanOrEqual(1);
  });

  test("desktop: opening the search doesn't scroll or add room", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openHomeSearch(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom)).toBe("0px");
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
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom)).toBe("0px");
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

  test("search: bar 96px from the top, suggestions below, nothing moves", async ({ page }, testInfo) => {
    await openCriteria(page);
    const input = await openCriteriaSearch(page);
    await expect(summaryButton(page)).toHaveCount(0); // the bar makes way
    await trackScrolling(page);
    await settle(page);
    const start = await barPosition(page);
    expect(Math.abs(start.top - SEARCH_TOP), `bar top is at ${start.top}px`).toBeLessThanOrEqual(0.5);

    await showKeyboard(page, keyboardHeight(page));
    await settle(page);
    await expectStaysPut(page, input, start);

    await input.fill("NG6");
    await expect(page.getByRole("option")).toHaveCount(3);
    const shot = join(testInfo.project.outputDir, "mobile-screens", testInfo.project.name, "criteria-search-keyboard.png");
    await page.screenshot({ path: shot });
    await testInfo.attach("criteria-search-keyboard screenshot", { path: shot, contentType: "image/png" });
  });

  test("search: placed below the top of the visible area when iOS has panned it", async ({ page }) => {
    await openCriteria(page);
    await panVisualViewport(page, 40);
    await openCriteriaSearch(page);
    await settle(page);
    const pos = await barPosition(page);
    expect(Math.abs(pos.top - SEARCH_TOP), `bar top is ${pos.top}px below the visible top`).toBeLessThanOrEqual(0.5);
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

test.describe("how it works – mobile", () => {
  const lists = (page) => ({
    steps: page.locator("main ol").first(),
    sources: page.getByRole("heading", { name: "Where the data comes from" }).locator("xpath=..").locator("ul"),
  });

  test("steps and sources are each one card of full-width rows", async ({ page }) => {
    await page.goto("/howitworks");
    for (const [name, list] of Object.entries(lists(page))) {
      const box = await list.boundingBox();
      const rows = await list.locator(":scope > li").evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.x, width: r.width };
        })
      );
      expect(rows.length, `${name} rows`).toBeGreaterThan(2);
      for (const row of rows) {
        expect(Math.abs(row.x - box.x), `${name}: row starts at the card's edge`).toBeLessThanOrEqual(1);
        expect(Math.abs(row.width - box.width), `${name}: row fills the card`).toBeLessThanOrEqual(1);
      }
    }
  });

  test("each source's coverage sits on the same row as its name", async ({ page }) => {
    await page.goto("/howitworks");
    const rows = lists(page).sources.locator(":scope > li");
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      const name = await rows.nth(i).locator("h3").boundingBox();
      const covers = await rows.nth(i).locator("h3 + p").boundingBox();
      expect(covers.x, "coverage is to the right of the name").toBeGreaterThan(name.x + name.width);
      expect(Math.abs(covers.y - name.y), "same row").toBeLessThanOrEqual(6);
    }
  });

  test("closing CTA: search with defaults opens the search bar in place", async ({ page }, testInfo) => {
    await page.goto("/howitworks");
    await page.getByRole("button", { name: "Search with defaults" }).click();
    await expect(page.getByPlaceholder("Enter a postcode")).toBeFocused();
    expect(new URL(page.url()).pathname).toBe("/howitworks");
    await checkPage(page, testInfo, "how-it-works-search-open");
  });

  test("desktop keeps the three step cards side by side", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/howitworks");
    const tops = await lists(page).steps.locator(":scope > li").evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().top))
    );
    expect(new Set(tops).size, "one row of steps").toBe(1);
  });
});

// ── Results: postcode not found ─────────────────────────────────────────────
// postcodes.io is mocked to answer 404, so no live APIs are needed.

const MISSING_POSTCODE = "ZZ99 9ZZ";
const RETRY_POSTCODE = "NG6 8JA";

async function openNotFound(page) {
  // Lookups only (not autocomplete, which has a further path segment).
  await page.route("https://api.postcodes.io/postcodes/*", (route) => {
    const query = decodeURIComponent(new URL(route.request().url()).pathname.split("/")[2]);
    // The retry is left pending, so the page stays on its loading state.
    if (query.toUpperCase() === RETRY_POSTCODE) return;
    return route.fulfill({ status: 404, json: { status: 404, error: "Postcode not found" } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Search with defaults" }).click();
  const input = page.getByPlaceholder("Enter a postcode");
  await input.fill(MISSING_POSTCODE);
  await input.press("Enter");
  await expect(page.getByRole("heading", { name: "We couldn't find that postcode" })).toBeVisible();
}

test.describe("results – postcode not found", () => {
  test("heading, searched postcode and a search bar", async ({ page }, testInfo) => {
    await openNotFound(page);
    const main = page.getByRole("main");
    await expect(main.getByText(`You searched for ${MISSING_POSTCODE}`)).toBeVisible();
    await expect(main.getByPlaceholder("Enter a postcode")).toHaveValue(MISSING_POSTCODE);
    await expect(main.getByRole("alert")).toHaveCount(0);
    await checkPage(page, testInfo, "results-not-found");
  });

  test("desktop: the same state", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openNotFound(page);
    const main = page.getByRole("main");
    await expect(main.getByText(`You searched for ${MISSING_POSTCODE}`)).toBeVisible();
    await expect(main.getByPlaceholder("Enter a postcode")).toHaveValue(MISSING_POSTCODE);
  });

  test("searching again starts a new lookup", async ({ page }) => {
    await openNotFound(page);
    const input = page.getByRole("main").getByPlaceholder("Enter a postcode");
    await input.fill(RETRY_POSTCODE);
    await input.press("Enter");
    await expect(page.getByRole("heading", { name: "We couldn't find that postcode" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: `Scoring ${RETRY_POSTCODE}` })).toBeVisible();
  });
});
