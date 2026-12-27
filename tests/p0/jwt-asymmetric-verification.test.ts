import { describe, expect, it } from "vitest";
import { verifyJwtSession, type P0Env } from "../../cloudflare/src/middleware/policy-and-auth";

const encoder = new TextEncoder();
const b64url = (bytes: Uint8Array) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_");
};
const encodeJson = (value: unknown) => b64url(encoder.encode(JSON.stringify(value)));

async function makeKey(algorithm: "EdDSA" | "RS256" | "ES256"): Promise<CryptoKeyPair> {
  if (algorithm === "EdDSA") return await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]) as CryptoKeyPair;
  if (algorithm === "RS256") return await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  return await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
}
async function signedToken(algorithm: "EdDSA" | "RS256" | "ES256", privateKey: CryptoKey, claims: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: algorithm, typ: "JWT", kid: "test-key-1" });
  const payload = encodeJson({ iss: "oq-owner-auth", aud: "oq-owner-apps", sub: "owner-a", tenant_id: "tenant-a", sid: "session-a", iat: now, exp: now + 600, ...claims });
  const input = header + "." + payload;
  const signAlgorithm: any =
    algorithm === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : algorithm === "EdDSA" ? { name: "Ed25519" } : { name: "RSASSA-PKCS1-v1_5" };
  const signature = new Uint8Array(await crypto.subtle.sign(signAlgorithm, privateKey, encoder.encode(input)));
  return input + "." + b64url(signature);
}
function fakeEnv(policyAlgorithms: string, jwks: string): P0Env {
  const db = {
    prepare(sql: string) {
      const statement = {
        bind(..._args: unknown[]) { return statement; },
        async first<T>() {
          if (sql.includes("FROM auth_trust_policies")) return {
            issuer: "oq-owner-auth", audience: "oq-owner-apps", allowed_algorithms_json: policyAlgorithms,
            max_token_age_seconds: 900, clock_skew_seconds: 60, enabled: 1,
          } as T;
          if (sql.includes("FROM auth_sessions")) return {
            id: "owner-a", email: "owner@example.test", role: "owner", tenant_id: "tenant-a",
            auth_session_id: "session-a", expires_at: new Date(Date.now() + 600_000).toISOString(),
            issuer: "oq-owner-auth", audience: "oq-owner-apps",
          } as T;
          return null;
        },
      };
      return statement;
    },
  };
  return { DB: db as never, OWNER_JWT_PUBLIC_JWKS: jwks };
}

describe("asymmetric JWT trust verification", () => {
  for (const algorithm of ["EdDSA", "RS256", "ES256"] as const) {
    it("accepts a correctly signed " + algorithm + " token with a pinned public JWK", async () => {
      const pair = await makeKey(algorithm);
      const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
      const jwks = JSON.stringify({ keys: [{ ...publicJwk, kid: "test-key-1", alg: algorithm, use: "sig", key_ops: ["verify"] }] });
      const token = await signedToken(algorithm, pair.privateKey);
      const request = new Request("https://oqvarento.test/api/v1/owner/security/scan", { headers: { Authorization: "Bearer " + token } });
      await expect(verifyJwtSession(request, fakeEnv('["EdDSA","RS256","ES256"]', jwks), "owner"))
        .resolves.toMatchObject({ id: "owner-a", tenant_id: "tenant-a", role: "owner" });
    });
  }

  it("rejects HS256 even when a legacy policy lists it", async () => {
    const token = [encodeJson({ alg: "HS256", typ: "JWT", kid: "legacy" }), encodeJson({
      iss: "oq-owner-auth", aud: "oq-owner-apps", sub: "owner-a", tenant_id: "tenant-a",
      sid: "session-a", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 600,
    }), "AA"].join(".");
    const request = new Request("https://oqvarento.test/api/v1/owner/security/scan", { headers: { Authorization: "Bearer " + token } });
    await expect(verifyJwtSession(request, fakeEnv('["HS256","EdDSA"]', '{"keys":[]}'), "owner"))
      .rejects.toMatchObject({ code: "jwt_algorithm_rejected" });
  });

  it("rejects a signature key identifier that is not configured", async () => {
    const pair = await makeKey("RS256");
    const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const jwks = JSON.stringify({ keys: [{ ...publicJwk, kid: "different-key", alg: "RS256", use: "sig", key_ops: ["verify"] }] });
    const token = await signedToken("RS256", pair.privateKey);
    const request = new Request("https://oqvarento.test/api/v1/owner/security/scan", { headers: { Authorization: "Bearer " + token } });
    await expect(verifyJwtSession(request, fakeEnv('["RS256"]', jwks), "owner"))
      .rejects.toMatchObject({ code: "jwt_verification_key_unknown" });
  });

  it("rejects an asymmetric algorithm omitted from the tenant trust policy", async () => {
    const pair = await makeKey("RS256");
    const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const jwks = JSON.stringify({ keys: [{ ...publicJwk, kid: "test-key-1", alg: "RS256", use: "sig", key_ops: ["verify"] }] });
    const token = await signedToken("RS256", pair.privateKey);
    const request = new Request("https://oqvarento.test/api/v1/owner/security/scan", { headers: { Authorization: "Bearer " + token } });
    await expect(verifyJwtSession(request, fakeEnv('["EdDSA"]', jwks), "owner"))
      .rejects.toMatchObject({ code: "owner_auth_trust_policy_disabled" });
  });
});
