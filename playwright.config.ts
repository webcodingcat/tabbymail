import { defineConfig } from "@playwright/test";

// End-to-end tests: real browser and real app windows. The list reporter
// logs each test as it starts and ends.
export default defineConfig({
  testDir: "e2e",
  reporter: [["list"]],
  timeout: 120_000,
  globalTimeout: 20 * 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
});
