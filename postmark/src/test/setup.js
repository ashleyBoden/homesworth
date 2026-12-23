// Runs before each test file (see `test.setupFiles` in vite.config.js).
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { server } from "../mocks/server";

// Run the app as it runs in production. In development OverpassAPI uses a
// bundled sample instead of fetching, which would skip the Overpass handlers.
vi.stubEnv("DEV", false);

// A fixed "today", so the last five years of Land Registry sales (2022–2026)
// match the fixtures. Only Date is affected; timers run normally.
vi.setSystemTime(new Date("2026-12-14T12:00:00Z"));

// jsdom has no matchMedia. Every media query is false (so the desktop layout
// renders) except prefers-reduced-motion, so the score and charts show their
// final values straight away instead of animating.
window.matchMedia = (query) => ({
  media: query,
  matches: query.includes("prefers-reduced-motion"),
  addEventListener() {},
  removeEventListener() {},
});

// jsdom has no ResizeObserver either; charts and useFitsWidth need one.
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Fake APIs for every request. A request with no handler never reaches the
// network: MSW makes it fail. The app catches failed requests itself (one
// failing API only hides its card), so that alone wouldn't fail the test;
// unhandled requests are noted here and fail it afterwards.
const unhandledRequests = [];
server.events.on("request:unhandled", ({ request }) => {
  unhandledRequests.push(`${request.method} ${request.url}`);
});

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));

afterEach(() => {
  cleanup(); // unmount whatever the test rendered
  localStorage.clear(); // e.g. the remembered Schools filter
  server.resetHandlers(); // drop handlers added with server.use / setScenario
  if (unhandledRequests.length > 0) {
    const requests = unhandledRequests.splice(0).join("\n  ");
    throw new Error(`Requests with no MSW handler:\n  ${requests}`);
  }
});

afterAll(() => server.close());
