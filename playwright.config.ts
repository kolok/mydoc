import { defineConfig, devices } from "@playwright/test";
import { BASE_URL, e2eEnv } from "./tests/e2e/env";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "en-US",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        storageState: "tests/e2e/.auth/demo.json",
      },
      dependencies: ["setup"],
      testIgnore: /proconnect\.spec\.ts/,
    },
    { name: "proconnect", use: { ...devices["Desktop Chrome"] }, testMatch: /proconnect\.spec\.ts/ },
  ],
  webServer: {
    command: `pnpm exec concurrently -k -n web,collab "next dev -p ${new URL(BASE_URL).port}" "tsx collab/server.ts"`,
    url: `${BASE_URL}/login`,
    env: e2eEnv,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
