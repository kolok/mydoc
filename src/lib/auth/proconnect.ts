import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTPayload } from "jose";

/**
 * ProConnect (formerly AgentConnect): French government OIDC provider.
 * Note: the userinfo endpoint returns a signed JWT (Content-Type application/jwt)
 * rather than JSON. Verified with JWKS from discovery.
 */
export interface ProConnectClaims extends JWTPayload {
  sub: string;
  email?: string;
  given_name?: string;
  usual_name?: string;
  uid?: string;
  siret?: string;
  idp_id?: string;
}

export const PROCONNECT_SCOPES = ["openid", "email", "given_name", "usual_name", "uid", "siret"];

interface Discovery {
  issuer: string;
  userinfo_endpoint: string;
  jwks_uri: string;
}

let discoveryCache: { url: string; doc: Discovery; jwks: ReturnType<typeof createRemoteJWKSet> } | null = null;

async function getDiscovery(url: string) {
  if (discoveryCache?.url === url) return discoveryCache;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`ProConnect discovery failed: ${res.status}`);
  const doc = (await res.json()) as Discovery;
  discoveryCache = { url, doc, jwks: createRemoteJWKSet(new URL(doc.jwks_uri)) };
  return discoveryCache;
}

/** Maps ProConnect claims to a better-auth user profile. */
export function mapProConnectClaims(claims: ProConnectClaims) {
  const name = [claims.given_name, claims.usual_name].filter(Boolean).join(" ").trim();
  return {
    id: claims.sub,
    sub: claims.sub,
    email: claims.email?.toLowerCase(),
    // ProConnect only delivers emails verified by the identity provider.
    emailVerified: true,
    name: name || claims.email || "Agent",
    image: undefined,
    siret: claims.siret,
    uid: claims.uid,
  };
}

/** Fetches userinfo, whether signed (JWT, ProConnect) or JSON (mock, other IdPs). */
export async function fetchProConnectUserInfo(discoveryUrl: string, accessToken: string) {
  const { doc, jwks } = await getDiscovery(discoveryUrl);
  const res = await fetch(doc.userinfo_endpoint, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`ProConnect userinfo failed: ${res.status}`);
  const contentType = res.headers.get("content-type") ?? "";
  let claims: ProConnectClaims;
  if (contentType.includes("application/jwt")) {
    const jwt = await res.text();
    const { payload } = await jwtVerify(jwt, jwks, { issuer: doc.issuer });
    claims = payload as ProConnectClaims;
  } else {
    claims = (await res.json()) as ProConnectClaims;
  }
  return mapProConnectClaims(claims);
}

export { decodeJwt };
