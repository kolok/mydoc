import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { genericOAuth } from "better-auth/plugins";
import { db, schema } from "../db";
import { bootstrapUser } from "../workspace/bootstrap";
import { fetchProConnectUserInfo, PROCONNECT_SCOPES } from "./proconnect";

const appUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3100";
const proconnectDiscovery =
  process.env.PROCONNECT_DISCOVERY_URL ??
  "https://fca.integ01.dev-agentconnect.fr/api/v2/.well-known/openid-configuration";
const proconnectEnabled = Boolean(process.env.PROCONNECT_CLIENT_ID);

export const auth = betterAuth({
  baseURL: appUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: process.env.ENABLE_PASSWORD_AUTH !== "false",
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["proconnect"] } },
  databaseHooks: {
    user: {
      create: {
        after: async (u) => {
          await bootstrapUser({ id: u.id, name: u.name, email: u.email });
        },
      },
    },
  },
  plugins: [
    genericOAuth({
      config: proconnectEnabled
        ? [
            {
              providerId: "proconnect",
              name: "ProConnect",
              discoveryUrl: proconnectDiscovery,
              clientId: process.env.PROCONNECT_CLIENT_ID!,
              clientSecret: process.env.PROCONNECT_CLIENT_SECRET,
              scopes: PROCONNECT_SCOPES,
              pkce: true,
              postLogoutRedirectURI: `${appUrl}/login`,
              authorizationUrlParams: { acr_values: "eidas1" },
              getUserInfo: async (tokens) => {
                if (!tokens.accessToken) return null;
                return fetchProConnectUserInfo(proconnectDiscovery, tokens.accessToken);
              },
            },
          ]
        : [],
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
