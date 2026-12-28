/** Isolated E2E environment: dedicated DB, ports, and mocked ProConnect. */
export const E2E_PORT = 3200;
export const E2E_COLLAB_PORT = 3201;
export const MOCK_OIDC_PORT = 3299;
export const BASE_URL = `http://localhost:${E2E_PORT}`;

export const e2eEnv: Record<string, string> = {
  NODE_ENV: "development",
  DATABASE_URL: "postgres://mydoc:mydoc@localhost:5443/mydoc_test",
  BETTER_AUTH_URL: BASE_URL,
  BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-32",
  NEXT_PUBLIC_APP_URL: BASE_URL,
  COLLAB_PORT: String(E2E_COLLAB_PORT),
  COLLAB_ALLOWED_ORIGINS: BASE_URL,
  NEXT_PUBLIC_COLLAB_URL: `ws://localhost:${E2E_COLLAB_PORT}`,
  ENABLE_PASSWORD_AUTH: "true",
  PROCONNECT_DISCOVERY_URL: `http://localhost:${MOCK_OIDC_PORT}/.well-known/openid-configuration`,
  PROCONNECT_CLIENT_ID: "mydoc-e2e",
  PROCONNECT_CLIENT_SECRET: "mydoc-e2e-secret",
  MARKETPLACE_EXAMPLE: "true",
  NEXT_DIST_DIR: ".next-e2e",
};

export const DEMO = { email: "demo@mydoc.local", password: "motdepasse123", name: "Camille Demo" };
export const AGENT = {
  sub: "agent-0001",
  email: "marie.curie@agents.gouv.fr",
  given_name: "Marie",
  usual_name: "Curie",
};
