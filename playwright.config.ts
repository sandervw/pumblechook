import { defineConfig } from "@playwright/test";
import { HOME } from "./tests/blackbox/support/home";

const LOCAL_ADDRESS = "http://localhost:8787";
const LIVE_SPECS = "**/*.live.spec.ts";

/** Black-box tests: local runs the built site, live runs production. */
export default defineConfig({
  testDir: "tests/blackbox",
  forbidOnly: Boolean(process.env.CI),
  // The 90-second limit is the CEO's; make tests faster instead.
  globalTimeout: 90_000,
  workers: process.env.CI ? "100%" : undefined,
  reporter: "list",
  projects: [
    { name: "local", testIgnore: LIVE_SPECS, use: { baseURL: LOCAL_ADDRESS } },
    { name: "live", testMatch: LIVE_SPECS, use: { baseURL: HOME } },
  ],
  webServer: {
    command: "npm run preview",
    url: LOCAL_ADDRESS,
    reuseExistingServer: !process.env.CI,
  },
});
