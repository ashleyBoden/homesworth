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

test("results", async ({ page, baseURL }, testInfo) => {
  test.setTimeout(90_000);
  const origin = process.env.RESULTS_BASE_URL ?? baseURL;
  const postcode = process.env.RESULTS_POSTCODE ?? "NG6 8JU";

  // Results reads the postcode from router state, so search from Home.
  await page.goto(new URL("/", origin).href);
  await page.getByRole("button", { name: "Search with defaults" }).click();
  const input = page.getByPlaceholder("Enter a postcode");
  await input.fill(postcode);
  await input.press("Enter");
  await expect(page.locator("h1", { hasText: postcode })).toBeVisible({ timeout: 60_000 });

  await checkPage(page, testInfo, "results");
});

// ── Home: search bar ────────────────────────────────────────────────────────
// Suggestions are mocked so the layout is the same on every run.

const SUGGESTIONS = ["NG6 8JA", "NG6 8JB", "NG6 8JD"];

async function openHomeSearch(page) {
  await page.route("https://api.postcodes.io/postcodes/*/autocomplete", (route) =>
    route.fulfill({ json: { status: 200, result: SUGGESTIONS } })
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Search with defaults" }).tap();
  const input = page.getByRole("combobox", { name: "Postcode" });
  await expect(input).toBeFocused();
  // The history entry is pushed in a router transition, just after the tap.
  await expect.poll(() => page.evaluate(() => history.state?.usr?.searchOpen)).toBe(true);
  return input;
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

// Where the search card (bar + suggestions) is, relative to the visible area.
async function barPosition(page) {
  // The hook aligns on the next animation frame.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return page.evaluate(() => {
    const vv = window.visualViewport;
    // The card that holds the input and the suggestions.
    const bar = document.querySelector("[role=combobox]").closest("form > div");
    const r = bar.getBoundingClientRect();
    return {
      top: r.top,
      bottom: r.bottom,
      docBottom: r.bottom + window.scrollY,
      visibleBottom: vv.height,
      scrollY: window.scrollY,
    };
  });
}

const GAP = 12; // gap the hook leaves above the keyboard

test.describe("home – search", () => {
  test("search open: screenshot and checks", async ({ page }, testInfo) => {
    const input = await openHomeSearch(page);
    await input.fill("NG6");
    await expect(page.getByRole("listbox", { name: "Postcode suggestions" })).toBeVisible();
    await expect(page.getByRole("option")).toHaveCount(3);
    await checkPage(page, testInfo, "home-search");
  });

  test("bar and suggestions sit just above the keyboard", async ({ page }, testInfo) => {
    const input = await openHomeSearch(page);
    const viewportHeight = page.viewportSize().height;
    // Roughly an iPhone keyboard with the suggestion strip.
    const keyboard = viewportHeight < 700 ? 260 : 336;
    await showKeyboard(page, keyboard);

    const expectAligned = (pos, label) => {
      // Never covered by the keyboard and never cut off at the top…
      expect(pos.bottom, `${label}: bottom is hidden behind the keyboard`).toBeLessThanOrEqual(pos.visibleBottom + 0.5);
      expect(pos.top, `${label}: top is scrolled off screen`).toBeGreaterThanOrEqual(0);
      // …and scrolled only as far as needed.
      const needed = Math.max(0, pos.docBottom + GAP - pos.visibleBottom);
      expect(Math.abs(pos.scrollY - needed), `${label}: scrolled ${pos.scrollY}px, needed ${needed}px`).toBeLessThanOrEqual(1);
    };

    expectAligned(await barPosition(page), "bar only");

    await input.fill("NG6");
    await expect(page.getByRole("option")).toHaveCount(3);
    const withSuggestions = await barPosition(page);
    expectAligned(withSuggestions, "with suggestions");
    // The suggestions are the tallest case, so this one must actually scroll.
    expect(withSuggestions.scrollY).toBeGreaterThan(0);

    const shot = join(testInfo.project.outputDir, "mobile-screens", testInfo.project.name, "home-search-keyboard.png");
    await page.screenshot({ path: shot });
    await testInfo.attach("home-search-keyboard screenshot", { path: shot, contentType: "image/png" });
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
