/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Vitest (npm test). See TESTING.md.
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    // Only tests in src: tests/mobile is Playwright (npm run test:mobile).
    include: ['src/**/*.test.{js,jsx}'],
  },
})
