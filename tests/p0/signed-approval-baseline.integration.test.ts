import { describe, expect, it } from "vitest";
import { dispatchP0ApiRequest } from "../../cloudflare/src/routes/p0-router";
import type { P0Env } from "../../cloudflare/src/middleware/policy-and-auth";

const APPROVAL_SECRET = "repository-approval-hmac-secret-0123456789";
const TENANT = "tenant-1";
const OWNER = "owner-1";
const SESSION = "session-1";
const PROJECT = "project-1";
const COMMIT = "a".repeat(40);
const NONCE = "b".repeat(32);
const REPO_URL = "https://github.com/sotakofficial/OQ-VARENTO";
const BRANCH = "feat/p0-security-closure-clean";
const EXPIRES = new Date(Date.now() + 5 * 60_000).toISOString();

const encoder = new TextEncoder();
const JWT_KEY_PAIR = (await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
const JWT_PUBLIC_JWK = await crypto.subtle.exportKey("jwk", JWT_KEY_PAIR.publicKey);
const JWT_JWKS = JSON.stringify({ keys: [{ ...JWT_PUBLIC_JWK, kid: "owner-test-key", alg: "RS256", use: "sig", key_ops: ["verify"] }] });
const toBase64Url = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
};
const fromText = (value: string): string => toBase64Url(encoder.encode(value));
const hex = (bytes: Uint8Array): string => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

async function hmac(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  let binary = "";
  for (const byte of signature) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function canonicalPayload(): string {
  return JSON.stringify({ project_id: PROJECT, repo_url: REPO_URL, branch: BRANCH, commit_sha: COMMIT, expires_at: EXPIRES });
}

async function signedOwnerToken(overrides: Record<string, unknown> = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = fromText(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "owner-test-key" }));
  const claims = fromText(JSON.stringify({
    iss: "oq-owner-auth", aud: "oq-owner-apps", sub: OWNER, tenant_id: TENANT,
    sid: SESSION, iat: now, exp: now + 600, ...overrides,
  }));
  const input = header + "." + claims;
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", JWT_KEY_PAIR.privateKey, encoder.encode(input)));
  return input + "." + toBase64Url(signature);
}

type FixtureOptions = {
  freshStepUp?: boolean;
  signature?: string;
  issuer?: string;
  audience?: string;
};

async function fixture(options: FixtureOptions = {}) {
  const payload = canonicalPayload();
  const signature = options.signature ?? await hmac(payload, APPROVAL_SECRET);
  const digest = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(payload))));
  const signedRow = {
    id: "signed-approval-1", approval_id: "approval-1", project_id: PROJECT, employee_agent_id: "employee-1",
    repository_owner: "sotakofficial", repository_name: "OQ-VARENTO", repo_url: REPO_URL,
    branch_name: BRANCH, commit_sha: COMMIT, expires_at: EXPIRES, signature_b64: signature,
    signing_key_version: "v1", nonce: NONCE, used_at: null, consumed_at: null, payload_sha256: digest,
  };
  const calls: string[] = [];
  const DB = {
    prepare(sql: string) {
      calls.push(sql);
      const statement = {
        bind(..._params: unknown[]) { return statement; },
        async first<T>() {
          if (sql.includes("FROM system_settings WHERE key='billing_policy'")) {
            return { value_json: JSON.stringify({ mode: "free-only", paid_services_allowed: false, automatic_upgrades_allowed: false }) } as T;
          }
          if (sql.includes("FROM global_kill_state")) return { active: 0 } as T;
          if (sql.includes("FROM auth_sessions")) return {
            id: OWNER, email: "owner@example.test", role: "owner", tenant_id: TENANT,
            auth_session_id: SESSION, expires_at: new Date(Date.now() + 600_000).toISOString(),
            issuer: "oq-owner-auth", audience: "oq-owner-apps",
          } as T;
          if (sql.includes("FROM auth_trust_policies")) return {
            issuer: "oq-owner-auth", audience: "oq-owner-apps", enabled: 1,
            allowed_algorithms_json: '["EdDSA","RS256","ES256"]', max_token_age_seconds: 900, clock_skew_seconds: 60,
          } as T;
          if (sql.includes("FROM owner_step_up_sessions")) {
            return options.freshStepUp === false ? null : { expires_at: new Date(Date.now() + 60_000).toISOString() } as T;
          }
          if (sql.includes("FROM repository_signed_approvals")) return signedRow as T;
          if (sql.includes("FROM projects p JOIN manager_assignments")) return { project_id: PROJECT, employee_id: "employee-1" } as T;
          return null;
        },
        async run() { return { meta: { changes: 1 } }; },
        async all<T>() { return { results: [] as T[] }; },
      };
      return statement;
    },
    async batch() { return []; },
  };
  const env = {
    DB,
    GLOBAL_STATE: { async get() { return "0"; }, async put() {}, async delete() {} },
    OWNER_JWT_PUBLIC_JWKS: JWT_JWKS,
    APPROVAL_HMAC_SECRET: APPROVAL_SECRET,
    APPROVAL_HMAC_KEY_VERSION: "v1",
  } as unknown as P0Env;
  const token = await signedOwnerToken({
    ...(options.issuer ? { iss: options.issuer } : {}),
    ...(options.audience ? { aud: options.audience } : {}),
  });
  const request = new Request("https://oqvarento.test/api/v1/owner/approvals/decision", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({
      approvalId: "approval-1", decision: "approved", projectId: PROJECT, repoUrl: REPO_URL,
      branch: BRANCH, commitSha: COMMIT, nonce: NONCE, note: "P0 integration test",
    }),
  });
  return { env, request, calls };
}

describe("signed approval on the existing P0 auth baseline", () => {
  it("accepts only a valid owner JWT, matching issuer/audience, fresh step-up and HMAC-SHA256 signature", async () => {
    const f = await fixture();
    const response = await dispatchP0ApiRequest(f.request, f.env);
    const responseBody = await response?.clone().json();
    expect(response?.status, JSON.stringify(responseBody)).toBe(200);
    expect(await response?.json()).toMatchObject({ ok: true, approvalId: "approval-1", decision: "approved", consumed: true });
    expect(f.calls.some((sql) => sql.includes("SET used_at=?,consumed_at=?"))).toBe(true);
    expect(f.calls.some((sql) => sql.includes("INSERT INTO audit_logs"))).toBe(true);
  });

  it("rejects an invalid HMAC-SHA256 signature with HTTP 401", async () => {
    const f = await fixture({ signature: await hmac(canonicalPayload() + "tampered", APPROVAL_SECRET) });
    const response = await dispatchP0ApiRequest(f.request, f.env);
    expect(response?.status).toBe(401);
    expect(await response?.json()).toMatchObject({ error: "signed_approval_signature_invalid" });
    expect(f.calls.some((sql) => sql.includes("UPDATE repository_signed_approvals"))).toBe(false);
  });

  it("rejects a JWT with the wrong issuer using HTTP 401", async () => {
    const f = await fixture({ issuer: "untrusted-issuer" });
    const response = await dispatchP0ApiRequest(f.request, f.env);
    expect(response?.status).toBe(401);
    expect(await response?.json()).toMatchObject({ error: "jwt_issuer_audience_rejected" });
  });

  it("rejects a JWT with the wrong audience using HTTP 401", async () => {
    const f = await fixture({ audience: "untrusted-audience" });
    const response = await dispatchP0ApiRequest(f.request, f.env);
    expect(response?.status).toBe(401);
    expect(await response?.json()).toMatchObject({ error: "jwt_issuer_audience_rejected" });
  });

  it("rejects an approval without a fresh server-verified 2FA step-up before reading its signed record", async () => {
    const f = await fixture({ freshStepUp: false });
    const response = await dispatchP0ApiRequest(f.request, f.env);
    expect(response?.status).toBe(403);
    expect(await response?.json()).toMatchObject({ error: "step_up_required" });
    expect(f.calls.some((sql) => sql.includes("FROM repository_signed_approvals"))).toBe(false);
  });
});
