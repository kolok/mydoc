import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchProConnectUserInfo } from "@/lib/auth/proconnect";

/** Faux ProConnect qui renvoie un userinfo signé (application/jwt), comme le vrai. */
describe("ProConnect : userinfo signé", () => {
  let server: Server;
  let base = "";
  let forgedWithOtherKey = false;

  beforeAll(async () => {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const other = await generateKeyPair("RS256");
    const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256", use: "sig" };
    server = createServer(async (req, res) => {
      if (req.url === "/.well-known/openid-configuration") {
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ issuer: base, userinfo_endpoint: `${base}/userinfo`, jwks_uri: `${base}/jwks` }));
      } else if (req.url === "/jwks") {
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ keys: [jwk] }));
      } else if (req.url === "/userinfo") {
        if (req.headers.authorization !== "Bearer good-token") {
          res.statusCode = 401;
          return res.end();
        }
        const jwt = await new SignJWT({
          email: "Agent@Gouv.fr",
          given_name: "Ada",
          usual_name: "Lovelace",
          siret: "110",
        })
          .setProtectedHeader({ alg: "RS256", kid: "k1" })
          .setSubject("sub-42")
          .setIssuer(base)
          .setIssuedAt()
          .sign(forgedWithOtherKey ? other.privateKey : privateKey);
        res.setHeader("content-type", "application/jwt");
        res.end(jwt);
      } else {
        res.statusCode = 404;
        res.end();
      }
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => server.close());

  it("vérifie la signature et mappe le profil", async () => {
    const u = await fetchProConnectUserInfo(`${base}/.well-known/openid-configuration`, "good-token");
    expect(u).toMatchObject({ sub: "sub-42", email: "agent@gouv.fr", name: "Ada Lovelace", siret: "110" });
  });

  it("rejette un userinfo signé par une autre clé", async () => {
    forgedWithOtherKey = true;
    await expect(fetchProConnectUserInfo(`${base}/.well-known/openid-configuration`, "good-token")).rejects.toThrow();
    forgedWithOtherKey = false;
  });

  it("échoue avec un jeton invalide", async () => {
    await expect(fetchProConnectUserInfo(`${base}/.well-known/openid-configuration`, "bad")).rejects.toThrow(/401/);
  });
});
