import path from "node:path";
import { defineConfig } from "vitest/config";
import { e2eEnv } from "./tests/e2e/env";

/** Server actions against the dedicated test database (`pnpm db:up`), wiped before each run. */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/integration/empty.ts"),
    },
  },
  test: {
    include: ["tests/integration/**/*.test.ts", "src/marketplace/**/*.integration.test.ts"],
    environment: "node",
    globalSetup: "tests/integration/global-setup.ts",
    fileParallelism: false,
    env: { DATABASE_URL: e2eEnv.DATABASE_URL },
  },
});
