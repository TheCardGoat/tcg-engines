import { defineConfig, devices } from "@playwright/test";

const origin = process.env.LORCANA_E2E_BASE_URL
  ? new URL(process.env.LORCANA_E2E_BASE_URL).origin
  : "http://127.0.0.1:5174";
const isCi = !!process.env.CI;

export default defineConfig({
  testMatch: "**/*.e2e.ts",
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  reporter: [["html", { open: "never" }], ["list"]],
  webServer: process.env.LORCANA_E2E_BASE_URL
    ? undefined
    : {
        // The dev server reuses build-dev when it exists. Refresh it for this run.
        command:
          "pnpm run build:dev && pnpm --dir ../../../apps/multi-game-simulator exec vp dev --host 127.0.0.1 --port 5174 --strictPort",
        // Prebundle just this game before the first practice page hydrates.
        env: { GAME_SLUG: "lorcana", VITE_OPTIMIZE_DEPS_DISCOVERY: "false" },
        url: "http://127.0.0.1:5174/lorcana/simulator/practice",
        reuseExistingServer: true,
        timeout: 120_000,
      },
  use: {
    baseURL: origin,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: process.env.E2E_BROWSER_CHANNEL },
    },
  ],
});
