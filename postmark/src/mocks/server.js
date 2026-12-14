// The MSW server for tests. Started, reset and stopped in src/test/setup.js.
import { setupServer } from "msw/node";
import { handlers } from "./handlers";

export const server = setupServer(...handlers);
