# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Mobile checks

`npm run test:mobile` runs Playwright against every page at 375×667 and 390×844. It saves screenshots to `test-results/mobile-screens/`, and fails if a page scrolls sideways, if a button or link is under 44px, or if input text is under 16px.

The first run needs `npx playwright install chromium`. By default it starts the Vite dev server. Two environment variables change what it checks:

- `BASE_URL`: check a deployed build instead of the local server.
- `RESULTS_BASE_URL`: check only Results against another origin, for example the Vercel preview (Results uses live APIs).

`RESULTS_POSTCODE` sets the postcode for Results (default `NG6 8JU`).
