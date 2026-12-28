import { execSync } from "node:child_process";
import { e2eEnv } from "../e2e/env";

export default function setup() {
  execSync("pnpm exec tsx scripts/reset-db.ts && pnpm exec drizzle-kit migrate", {
    env: { ...process.env, DATABASE_URL: e2eEnv.DATABASE_URL },
    stdio: "ignore",
  });
}
