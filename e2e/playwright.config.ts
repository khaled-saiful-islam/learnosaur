import { defineConfig } from "@playwright/test";

/**
 * As people have it. Playwright's usual Chromium is a smaller one, and it never keeps a page alive
 * after someone leaves, so it hid a way into the parent area.
 */
const chrome = {
  channel: "chromium",
  launchOptions: { ignoreDefaultArgs: ["--disable-back-forward-cache"] },
};

export default defineConfig({
  testMatch: "*.spec.ts",
  fullyParallel: true,
  forbidOnly: true,
  // Several sets of tests may share one computer, so give a slow page the time to come.
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: "http://localhost:5173",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "phone", use: { ...chrome, viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "computer", use: { ...chrome, viewport: { width: 1440, height: 900 } } },
    // Many families have an iPhone or iPad. What matters most runs in Safari's engine too.
    {
      name: "safari",
      testMatch: ["journeys.spec.ts", "late-reply.spec.ts"],
      use: { browserName: "webkit", viewport: { width: 390, height: 844 }, hasTouch: true },
    },
    // It keeps pages alive in its own way. Playwright turns that off, so turn it on again.
    {
      name: "firefox",
      testMatch: "late-reply.spec.ts",
      use: {
        browserName: "firefox",
        launchOptions: { firefoxUserPrefs: { "fission.bfcacheInParent": true } },
      },
    },
  ],
});
