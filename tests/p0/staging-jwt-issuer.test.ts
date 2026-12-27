import { describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
// @ts-expect-error The staging Worker entrypoint is JavaScript and intentionally has no declaration bundle.
import { issueMobileAccessToken } from "../../cloudflare/src/auth/mobile-jwt-issuer.js";

const decodeBytes = (part: string) => Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - part.length % 4) % 4)), (c) => c.charCodeAt(0));
const decodeJson = (part: string) => JSON.parse(new TextDecoder().decode(decodeBytes(part)));

async function keyMaterial(kid: string) {
  const pair = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = { ...(await webcrypto.subtle.exportKey("jwk", pair.privateKey)), kid, alg: "ES256", use: "sig" };
  const publicJwk = { ...(await webcrypto.subtle.exportKey("jwk", pair.publicKey)), kid, alg: "ES256", use: "sig", key_ops: ["verify"] };
  return { privateJwk, publicJwk };
}
function makeEnv(owner: Awaited<ReturnType<typeof keyMaterial>>, user: Awaited<ReturnType<typeof keyMaterial>>) {
  return {
    OWNER_JWT_PRIVATE_JWK: JSON.stringify(owner.privateJwk),
    OWNER_JWT_PUBLIC_JWKS: JSON.stringify({ keys: [owner.publicJwk] }),
    USER_JWT_PRIVATE_JWK: JSON.stringify(user.privateJwk),
    USER_JWT_PUBLIC_JWKS: JSON.stringify({ keys: [user.publicJwk] }),
  };
}
async function verifyIssued(token: string, jwk: JsonWebKey & { kid: string }, issuer: string, audience: string, assertKid = true) {
  const [headerPart, payloadPart, signaturePart] = token.split(".");
  const header = decodeJson(headerPart!);
  const claims = decodeJson(payloadPart!);
  expect(header).toMatchObject({ alg: "ES256", typ: "JWT" });
  if (assertKid) expect(header.kid).toBe(jwk.kid);
  expect(claims).toMatchObject({ iss: issuer, aud: audience });
  const publicKey = await webcrypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  return webcrypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, decodeBytes(signaturePart!), new TextEncoder().encode(headerPart + "." + payloadPart));
}

describe("Staging asymmetric mobile JWT issuer", () => {
  it("issues an ES256 owner token using only the owner key", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try {
      const owner = await keyMaterial("owner-stage-k1");
      const user = await keyMaterial("user-stage-k1");
      const token = await issueMobileAccessToken(makeEnv(owner, user), "owner-1", "oqv-stage-primary", "session-owner-1", "owner");
      expect(await verifyIssued(token.accessToken, owner.publicJwk as unknown as JsonWebKey & { kid: string }, "oq-owner-auth", "oq-owner-apps")).toBe(true);
      expect(await verifyIssued(token.accessToken, user.publicJwk as unknown as JsonWebKey & { kid: string }, "oq-owner-auth", "oq-owner-apps", false)).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });

  it("issues an ES256 user token using only the user key", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try {
      const owner = await keyMaterial("owner-stage-k1");
      const user = await keyMaterial("user-stage-k1");
      const token = await issueMobileAccessToken(makeEnv(owner, user), "user-1", "tenant-user-1", "session-user-1", "user");
      expect(await verifyIssued(token.accessToken, user.publicJwk as unknown as JsonWebKey & { kid: string }, "oq-user-auth", "oq-user-apps")).toBe(true);
      expect(await verifyIssued(token.accessToken, owner.publicJwk as unknown as JsonWebKey & { kid: string }, "oq-user-auth", "oq-user-apps", false)).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });

  it("fails closed when a signing key or JWKS is missing", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try { await expect(issueMobileAccessToken({}, "u", "t", "s", "user")).rejects.toThrow("jwt_signer_unconfigured"); }
    finally { vi.unstubAllGlobals(); }
  });

  it("fails closed when the private key does not match its public JWKS", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try {
      const owner = await keyMaterial("owner-stage-k1");
      const user = await keyMaterial("user-stage-k1");
      const env = makeEnv(owner, user);
      env.USER_JWT_PUBLIC_JWKS = JSON.stringify({ keys: [owner.publicJwk] });
      await expect(issueMobileAccessToken(env, "u", "t", "s", "user")).rejects.toThrow("jwt_signer_public_key_missing_or_ambiguous");
    } finally { vi.unstubAllGlobals(); }
  });
});
