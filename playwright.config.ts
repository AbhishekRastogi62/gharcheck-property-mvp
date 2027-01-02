import { defineConfig } from "@playwright/test";
const baseURL = process.env.SITE_URL || "http://127.0.0.1:4197/";
export default defineConfig({
  testDir: "./e2e",
  timeout: 60000,
  workers: 1,
  reporter: "list",
  use: { baseURL, channel: process.env.CI ? "chromium" : "chrome", acceptDownloads: true },
  webServer: process.env.SITE_URL
    ? undefined
    : {
        command: "npm --workspace @ghar-check/web run preview -- --port 4197 --strictPort",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
      },
});
