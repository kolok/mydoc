import { execSync } from "node:child_process";
import { OAuth2Server } from "oauth2-mock-server";
import { AGENT, e2eEnv, MOCK_OIDC_PORT } from "./env";

/**
 * 1. Réinitialise la base de test, applique les migrations, insère le seed.
 * 2. Démarre un faux fournisseur OIDC jouant le rôle de ProConnect.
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
  const env = { ...process.env, ...e2eEnv };
  execSync("pnpm exec tsx scripts/reset-db.ts && pnpm exec drizzle-kit migrate && pnpm exec tsx scripts/seed.ts", {
    env,
    stdio: "inherit",
  });

  return async () => {
    await oidc.stop();
  };
}
