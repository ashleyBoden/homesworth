import { defineConfig, devices } from "@playwright/test";

// Mobile layout checks (see docs/design/mobile/MOBILE.md → Testing).
// By default this starts the Vite dev server; set BASE_URL to check a
// deployed build instead (e.g. a Vercel preview).
const baseURL = process.env.BASE_URL ?? "http://localhost:5173";

const mobile = (width, height) => ({
  ...devices["Desktop Chrome"],
  viewport: { width, height },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});

export default defineConfig({
  testDir: "tests/mobile",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL },
  projects: [
    { name: "375x667", use: mobile(375, 667) },
    { name: "390x844", use: mobile(390, 844) },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run dev -- --port 5173 --strictPort",
        url: baseURL,
        reuseExistingServer: true,
      },
});
