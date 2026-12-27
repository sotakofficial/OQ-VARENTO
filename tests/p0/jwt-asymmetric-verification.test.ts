import { describe, expect, it } from "vitest";
import { verifyJwtSession, type P0Env } from "../../cloudflare/src/middleware/policy-and-auth";

const encoder = new TextEncoder();
type Surface = "owner" | "user";
type Algorithm = "EdDSA" | "RS256" | "ES256";
const b64url = (bytes: Uint8Array) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_");
};
const encodeJson = (value: unknown) => b64url(encoder.encode(JSON.stringify(value)));

async function makeKey(algorithm: Algorithm): Promise<CryptoKeyPair> {
  if (algorithm === "EdDSA") return await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]) as CryptoKeyPair;
  if (algorithm === "RS256") return await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  return await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
}
async function signedToken(
  algorithm: Algorithm,
  privateKey: CryptoKey,
  claims: Record<string, unknown> = {},
  surface: Surface = "owner",
  kid = "test-key-1",
) {
  const now = Math.floor(Date.now() / 1000);
  const issuer = surface === "owner" ? "oq-owner-auth" : "oq-user-auth";
  const audience = surface === "owner" ? "oq-owner-apps" : "oq-user-apps";
  const subject = surface === "owner" ? "owner-a" : "user-a";
  const header = encodeJson({ alg: algorithm, typ: "JWT", kid });
  const payload = encodeJson({
    iss: issuer, aud: audience, sub: subject, tenant_id: "tenant-a",
    sid: "session-a", iat: now, exp: now + 600, ...claims,
  });
  const input = header + "." + payload;
  const signAlgorithm: any =
    algorithm === "ES256" ? { name: "ECDSA", hash: "SHA-256" } :
    algorithm === "EdDSA" ? { name: "Ed25519" } : { name: "RSASSA-PKCS1-v1_5" };
  const signature = new Uint8Array(await crypto.subtle.sign(signAlgorithm, privateKey, encoder.encode(input)));
  return input + "." + b64url(signature);
}
function rawToken(header: Record<string, unknown>, claims: Record<string, unknown>, signature = "AA") {
  return encodeJson(header) + "." + encodeJson(claims) + "." + signature;
}
function fakeEnv(surface: Surface, policyAlgorithms: string, jwks?: string, role?: string): P0Env {
  let bound: unknown[] = [];
  const db = {
    prepare(sql: string) {
      const statement = {
        bind(...args: unknown[]) { bound = args; return statement; },
        async first<T>() {
          if (sql.includes("FROM auth_trust_policies")) {
            const trustSurface = surface === "owner" ? "owner" : "personal";
            if (bound[1] !== trustSurface) return null;
            return {
              issuer: surface === "owner" ? "oq-owner-auth" : "oq-user-auth",
              audience: surface === "owner" ? "oq-owner-apps" : "oq-user-apps",
              allowed_algorithms_json: policyAlgorithms,
              max_token_age_seconds: 900, clock_skew_seconds: 60, enabled: 1,
            } as T;
          }
          if (sql.includes("FROM auth_sessions")) return {
            id: bound[1], email: surface === "owner" ? "owner@example.test" : "user@example.test",
            role: role || (surface === "owner" ? "owner" : "member"), tenant_id: bound[2],
            auth_session_id: bound[0], expires_at: new Date(Date.now() + 600_000).toISOString(),
            issuer: bound[3], audience: bound[4],
          } as T;
          return null;
        },
      };
      return statement;
    },
  };
  const env: P0Env = { DB: db as never };
  if (jwks !== undefined) {
    if (surface === "owner") env.OWNER_JWT_PUBLIC_JWKS = jwks;
    else env.USER_JWT_PUBLIC_JWKS = jwks;
  }
  return env;
}
const requestFor = (token: string) => new Request("https://oqvarento.test/api/v1/security/scan", {
  headers: { Authorization: "Bearer " + token },
});
const expectRejected = async (token: string, env: P0Env, surface: Surface, status: number, code?: string) => {
  await expect(verifyJwtSession(requestFor(token), env, surface)).rejects.toMatchObject({
    status, ...(code ? { code } : {}),
  });
};
async function jwksFor(algorithm: Algorithm, publicKey: CryptoKey, kid = "test-key-1") {
  const publicJwk = await crypto.subtle.exportKey("jwk", publicKey);
  return JSON.stringify({ keys: [{ ...publicJwk, kid, alg: algorithm, use: "sig", key_ops: ["verify"] }] });
}

describe("asymmetric JWT trust verification", () => {
  for (const algorithm of ["EdDSA", "RS256", "ES256"] as const) {
    it("accepts a correctly signed " + algorithm + " owner token", async () => {
      const pair = await makeKey(algorithm);
      const token = await signedToken(algorithm, pair.privateKey);
      await expect(verifyJwtSession(requestFor(token), fakeEnv("owner", '["EdDSA","RS256","ES256"]', await jwksFor(algorithm, pair.publicKey)), "owner"))
        .resolves.toMatchObject({ id: "owner-a", tenant_id: "tenant-a", role: "owner", issuer: "oq-owner-auth" });
    });
  }

  it("rejects a token before its nbf time with HTTP 401", async () => {
    const pair = await makeKey("RS256");
    const token = await signedToken("RS256", pair.privateKey, { nbf: Math.floor(Date.now() / 1000) + 300 });
    await expectRejected(token, fakeEnv("owner", '["RS256"]', await jwksFor("RS256", pair.publicKey)), "owner", 401, "jwt_not_yet_valid");
  });

  it("rejects a malformed nbf claim with HTTP 401", async () => {
    const pair = await makeKey("RS256");
    const token = await signedToken("RS256", pair.privateKey, { nbf: "later" });
    await expectRejected(token, fakeEnv("owner", '["RS256"]', await jwksFor("RS256", pair.publicKey)), "owner", 401, "jwt_time_invalid");
  });

  for (const [label, jwks] of [
    ["missing", undefined],
    ["empty", ""],
    ["whitespace-only", "   "],
    ["malformed JSON", "{"],
    ["null JSON", "null"],
    ["empty key list", '{"keys":[]}'],
    ["invalid key-list shape", '{"keys":"not-an-array"}'],
  ] as const) {
    it("fails closed with HTTP 503 for " + label + " JWKS", async () => {
      const pair = await makeKey("RS256");
      const token = await signedToken("RS256", pair.privateKey);
      await expectRejected(token, fakeEnv("owner", '["RS256"]', jwks), "owner", 503);
    });
  }

  it("rejects a missing kid with HTTP 401", async () => {
    const pair = await makeKey("RS256");
    const token = rawToken({ alg: "RS256", typ: "JWT" }, {
      iss: "oq-owner-auth", aud: "oq-owner-apps", sub: "owner-a", tenant_id: "tenant-a",
      sid: "session-a", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 600,
    });
    await expectRejected(token, fakeEnv("owner", '["RS256"]', await jwksFor("RS256", pair.publicKey)), "owner", 401, "jwt_algorithm_rejected");
  });

  it("rejects an unknown kid with HTTP 401", async () => {
    const pair = await makeKey("RS256");
    const token = await signedToken("RS256", pair.privateKey);
    await expectRejected(token, fakeEnv("owner", '["RS256"]', await jwksFor("RS256", pair.publicKey, "another-key")), "owner", 401, "jwt_verification_key_unknown");
  });

  it("fails closed with HTTP 503 for duplicate configured kid values", async () => {
    const pair = await makeKey("RS256");
    const one = JSON.parse(await jwksFor("RS256", pair.publicKey));
    const token = await signedToken("RS256", pair.privateKey);
    await expectRejected(token, fakeEnv("owner", '["RS256"]', JSON.stringify({ keys: [one.keys[0], one.keys[0]] })), "owner", 503, "jwt_verifier_configuration_invalid");
  });

  for (const algorithm of ["HS256", "none", "PS256"] as const) {
    it("rejects unsupported JWT algorithm " + algorithm + " with HTTP 401", async () => {
      const token = rawToken({ alg: algorithm, typ: "JWT", kid: "test-key-1" }, {
        iss: "oq-owner-auth", aud: "oq-owner-apps", sub: "owner-a", tenant_id: "tenant-a",
        sid: "session-a", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 600,
      });
      await expectRejected(token, fakeEnv("owner", '["EdDSA","RS256","ES256"]', '{"keys":[]}'), "owner", 401, "jwt_algorithm_rejected");
    });
  }

  it("rejects an invalid signature with HTTP 401", async () => {
    const pair = await makeKey("RS256");
    const token = await signedToken("RS256", pair.privateKey);
    const parts = token.split(".");
    parts[2] = b64url(new Uint8Array(256));
    await expectRejected(parts.join("."), fakeEnv("owner", '["RS256"]', await jwksFor("RS256", pair.publicKey)), "owner", 401, "jwt_signature_invalid");
  });

  for (const [label, claims] of [
    ["wrong issuer", { iss: "oq-user-auth" }],
    ["wrong audience", { aud: "oq-user-apps" }],
    ["expired token", { exp: Math.floor(Date.now() / 1000) - 1 }],
    ["missing subject", { sub: "" }],
  ] as const) {
    it("rejects claims with HTTP 401: " + label, async () => {
      const pair = await makeKey("RS256");
      const token = await signedToken("RS256", pair.privateKey, claims);
      await expectRejected(token, fakeEnv("owner", '["RS256"]', await jwksFor("RS256", pair.publicKey)), "owner", 401);
    });
  }

  it("rejects an algorithm omitted from the D1 trust policy with HTTP 401", async () => {
    const pair = await makeKey("RS256");
    const token = await signedToken("RS256", pair.privateKey);
    await expectRejected(token, fakeEnv("owner", '["EdDSA"]', await jwksFor("RS256", pair.publicKey)), "owner", 401, "owner_auth_trust_policy_disabled");
  });

  it("accepts a valid user token only on the user surface", async () => {
    const pair = await makeKey("RS256");
    const token = await signedToken("RS256", pair.privateKey, {}, "user");
    const env = fakeEnv("user", '["RS256"]', await jwksFor("RS256", pair.publicKey));
    await expect(verifyJwtSession(requestFor(token), env, "user"))
      .resolves.toMatchObject({ id: "user-a", role: "member", issuer: "oq-user-auth" });
    await expectRejected(token, env, "owner", 401, "jwt_issuer_audience_rejected");
  });

  it("accepts a valid owner token only on the owner surface", async () => {
    const pair = await makeKey("RS256");
    const token = await signedToken("RS256", pair.privateKey);
    const env = fakeEnv("owner", '["RS256"]', await jwksFor("RS256", pair.publicKey));
    await expect(verifyJwtSession(requestFor(token), env, "owner"))
      .resolves.toMatchObject({ id: "owner-a", role: "owner", issuer: "oq-owner-auth" });
    await expectRejected(token, env, "user", 401, "jwt_issuer_audience_rejected");
  });

  it("does not accept an owner signing key from the user JWKS", async () => {
    const ownerPair = await makeKey("RS256");
    const userPair = await makeKey("RS256");
    const ownerToken = await signedToken("RS256", ownerPair.privateKey, {}, "user");
    const env = fakeEnv("user", '["RS256"]', await jwksFor("RS256", userPair.publicKey));
    await expectRejected(ownerToken, env, "user", 401, "jwt_signature_invalid");
  });
});
