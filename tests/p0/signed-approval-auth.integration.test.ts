import { describe, it, expect, vi } from "vitest";
import { handleOwnerApproval, hmacApprovalPayload } from "../../cloudflare/src/routes/owner-approvals";
import type { P0Env } from "../../cloudflare/src/middleware/policy-and-auth";

const encoder = new TextEncoder();
const b64url = (bytes: Uint8Array): string => btoa(Array.from(bytes, (value) => String.fromCharCode(value)).join(""))
  .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
const jsonPart = (value: unknown): string => b64url(encoder.encode(JSON.stringify(value)));

async function signedOwnerToken(): Promise<{ token: string; jwks: string }> {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  publicJwk.kid = "p0-owner-test-key";
  publicJwk.alg = "RS256";
  const now = Math.floor(Date.now() / 1000);
  const header = jsonPart({ alg: "RS256", typ: "JWT", kid: "p0-owner-test-key" });
  const claims = jsonPart({
    iss: "oq-owner-auth",
    aud: "oq-owner-apps",
    sub: "owner-1",
    tenant_id: "tenant-1",
    jti: "owner-session-1",
    iat: now,
    exp: now + 300,
  });
  const signingInput = header + "." + claims;
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, encoder.encode(signingInput)));
  return { token: signingInput + "." + b64url(signature), jwks: JSON.stringify({ keys: [publicJwk] }) };
}

async function approvalFixture(withFreshStepUp: boolean) {
  const { token, jwks } = await signedOwnerToken();
  const secret = "repository-approval-hmac-key-0123456789";
  const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
  const commitSha = "a".repeat(40);
  const nonce = "b".repeat(32);
  const repoUrl = "https://github.com/sotakofficial/OQ-VARENTO";
  const payload = JSON.stringify({
    project_id: "project-1",
    repo_url: repoUrl,
    branch: "feat/p0",
    commit_sha: commitSha,
    expires_at: expiresAt,
  });
  const signature = await hmacApprovalPayload(payload, secret);
  const signatureB64 = btoa(Array.from(signature, (value) => String.fromCharCode(value)).join(""));
  const signedRow = {
    id: "12345678-1234-4234-8234-123456789abc",
    approval_id: "approval-1",
    project_id: "project-1",
    repository_owner: "sotakofficial",
    repository_name: "OQ-VARENTO",
    branch_name: "feat/p0",
    commit_sha: commitSha,
    signature_b64: signatureB64,
    signature_algorithm: "HMAC-SHA256",
    expires_at: expiresAt,
    used_at: null,
    nonce,
    repo_url: repoUrl,
    signing_key_version: "v1",
    status: "pending",
  };
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, params: [] as unknown[] };
      calls.push(call);
      const statement = {
        bind(...params: unknown[]) { call.params = params; return statement; },
        async first() {
          if (sql.includes("FROM tenant_memberships")) return { role: "owner" };
          if (sql.includes("FROM auth_trust_policies")) return {
            issuer: "oq-owner-auth",
            audience: "oq-owner-apps",
            enabled: 1,
            allowed_algorithms_json: '["RS256"]',
            max_token_age_seconds: 900,
            clock_skew_seconds: 60,
          };
          if (sql.includes("FROM owner_step_up_sessions")) {
            return withFreshStepUp ? { expires_at: new Date(Date.now() + 60_000).toISOString() } : null;
          }
          if (sql.includes("FROM repository_signed_approvals s JOIN approvals a")) return signedRow;
          if (sql.includes("FROM projects p JOIN project_repository_connections")) return { id: "project-1" };
          return null;
        },
        async run() { return { meta: { changes: 1 } }; },
        async all() { return { results: [] }; },
      };
      return statement;
    },
  };
  const env = {
    DB,
    GLOBAL_KILL_SWITCH: { async get() { return "false"; }, async put() {}, async delete() {} },
    AUTH_JWKS: jwks,
    TOTP_ENCRYPTION_KEY: "unused-in-this-route-test",
    REPOSITORY_APPROVAL_HMAC_KEY: secret,
    REPOSITORY_APPROVAL_HMAC_KEY_VERSION: "v1",
    APP_ORIGIN: "https://oqvarento.test",
    WEBAUTHN_RP_ID: "oqvarento.test",
    GITHUB_TOKEN: "test-github-token",
  } as unknown as P0Env;
  const request = new Request("https://oqvarento.test/api/v1/owner/approvals/decision", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ id: signedRow.id, decision: "approved", note: "P0 signed approval test" }),
  });
  return { env, request, calls, signedRow };
}

describe("P0 signed repository approval authenticated integration", () => {
  it("returns 200 only for a valid owner JWT, fresh verified step-up, scoped record and valid HMAC", async () => {
    const fixture = await approvalFixture(true);
    const originalFetch = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ sha: fixture.signedRow.commit_sha })));
    try {
      const response = await handleOwnerApproval(fixture.request, fixture.env);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ ok: true, id: "approval-1", decision: "approved" });
      expect(fixture.calls.some((call) => call.sql.includes("SET used_at=?,consumed_at=?"))).toBe(true);
      expect(fixture.calls.some((call) => call.sql.includes("INSERT INTO audit_logs"))).toBe(true);
    } finally {
      vi.stubGlobal("fetch", originalFetch);
    }
  });

  it("keeps the 2FA step-up gate closed when no fresh verified step-up session exists", async () => {
    const fixture = await approvalFixture(false);
    const response = await handleOwnerApproval(fixture.request, fixture.env);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "OWNER_STEP_UP_REQUIRED" });
    expect(fixture.calls.some((call) => call.sql.includes("FROM repository_signed_approvals"))).toBe(false);
  });
});
