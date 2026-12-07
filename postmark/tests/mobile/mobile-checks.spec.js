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
