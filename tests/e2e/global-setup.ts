import { spawn } from "node:child_process";
import { once } from "node:events";
import { OAuth2Server } from "oauth2-mock-server";
import { AGENT, e2eEnv, MOCK_OIDC_PORT } from "./env";

/**
 * 1. Resets the test database, runs migrations, and seeds data.
 * 2. Starts a mock OIDC provider acting as ProConnect.
 */
export default async function globalSetup() {
  const oidc = new OAuth2Server();
  await oidc.issuer.keys.generate("RS256");
  oidc.service.on("beforeTokenSigning", (token) => {
    token.payload.sub = AGENT.sub;
  });
  oidc.service.on("beforeUserinfo", (res) => {
    res.body = { ...AGENT, uid: "1", siret: "11000201100044" };
  });
  await oidc.start(MOCK_OIDC_PORT, "localhost");
  try {
    await run("pnpm exec tsx scripts/reset-db.ts && pnpm exec drizzle-kit migrate && pnpm exec tsx scripts/seed.ts");
  } catch (error) {
    await oidc.stop();
    throw error;
  }

  return async () => {
    await oidc.stop();
  };
}

/**
 * Runs a shell command without blocking this process: the seed calls the mock OIDC provider
 * started above, which could not answer during an `execSync` (the seed then waits 5 minutes).
 */
async function run(command: string) {
  const child = spawn(command, { shell: true, env: { ...process.env, ...e2eEnv }, stdio: "inherit" });
  const [code] = await once(child, "exit");
  if (code !== 0) throw new Error(`E2E database setup failed (exit code ${code})`);
}
