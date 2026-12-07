import { defineConfig } from "vitest/config";

// Browser checks over the fixture site (test/visual/). Needs Chromium:
// `npx playwright install chromium` once. Run with `npm run test:visual`.
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/visual/**/*.browser.ts"],
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
});
