import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 1 : undefined,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  expect: {
    timeout: 3000,
    toHaveScreenshot: {
      animations: "disabled",
      maxDiffPixelRatio: 0.005
    }
  },
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName: "chromium",
    colorScheme: "dark",
    locale: "es-ES",
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },
  projects: [
    {
      name: "mobile-portrait",
      use: {
        viewport: { width: 390, height: 844 },
        screen: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true
      }
    },
    {
      name: "mobile-landscape",
      use: {
        viewport: { width: 844, height: 390 },
        screen: { width: 844, height: 390 },
        hasTouch: true,
        isMobile: true
      }
    }
  ],
  webServer: {
    command: "node tools/serve-preview.mjs",
    url: "http://127.0.0.1:4173/dev/preview.html",
    reuseExistingServer: !process.env.CI,
    timeout: 15000
  }
});
