import { describe, expect, it } from "vitest";
import { MobileAuthClient, MemoryMobileStore } from "../../packages/sdk/src/mobile-auth-client";
import { OWNER_API, USER_API, assertApiPathForRole } from "../../packages/sdk/src/api-contracts";
import { dispatchP0ApiRequest } from "../../cloudflare/src/routes/p0-router";
import { enforceCentralPolicy, isGlobalKillSwitchActive, P0PolicyError, verifyOwnerStepUp, verifyTotp, type AuthenticatedPrincipal, type P0Env } from "../../cloudflare/src/middleware/policy-and-auth";
import { handleOwnerApprovalDecision } from "../../cloudflare/src/routes/owner-approvals";
import { handleOwnerKillSwitch } from "../../cloudflare/src/routes/owner-kill-switch";
import { assertProjectEmployeeMembership, assertScopedRecord, assertTripleScope, scopedSql, IsolationViolation } from "../../cloudflare/src/db/isolation-guards";

const future = new Date(Date.now() + 300_000).toISOString();
const principal: AuthenticatedPrincipal = {
  id: "owner-user", tenant_id: "tenant-a", role: "owner", email: "owner@example.test",
  issuer: "oq-owner-auth", audience: "oq-owner-apps", auth_session_id: "session-a",
  token_iat: Math.floor(Date.now() / 1000),
};
function statementDb(handler: (sql: string, params: unknown[]) => unknown = () => null, seen: string[] = []) {
  const db = {
    prepare(sql: string) {
      let params: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) { params = values; return statement; },
        async first<T>() { return handler(sql, params) as T | null; },
        async all<T>() { return { results: (handler(sql, params) as T[] | null) || [] }; },
        async run() { seen.push(sql); return { success: true, meta: { changes: 1 } }; },
      };
      return statement;
    },
    async batch(statements: Array<{ run(): Promise<unknown> }>) {
      const results = [];
      for (const item of statements) results.push(await item.run());
      return results;
    },
  };
  return { db, seen };
}
const fakeEnv = (db: unknown, extras: Record<string, unknown> = {}) => ({ DB: db, ...extras }) as P0Env;
const baseSignedRow = (overrides: Record<string, unknown> = {}) => ({
  id: "signed-approval-a", approval_id: "approval-a", project_id: "project-a", employee_agent_id: "employee-a",
  repository_owner: "sotakofficial", repository_name: "OQ-VARENTO", repo_url: "https://github.com/sotakofficial/OQ-VARENTO", branch_name: "feat/p0",
  commit_sha: "a".repeat(40), expires_at: future, signature_b64: btoa("x".repeat(32)),
  signing_key_version: "v1", nonce: "nonce_012345678901234567890123456789",
  used_at: null, consumed_at: null, payload_sha256: "0".repeat(64), ...overrides,
});
const approvalRequest = (overrides: Record<string, unknown> = {}) => new Request("https://oqvarento.test/api/v1/owner/approvals/decision", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({
    approvalId: "approval-a", decision: "approved", projectId: "project-a",
    repoUrl: "https://github.com/sotakofficial/OQ-VARENTO", branch: "feat/p0",
    commitSha: "a".repeat(40), nonce: "nonce_012345678901234567890123456789", ...overrides,
  }),
});

describe("P0 API contracts and mobile boundary", () => {
  it("routes mobile personal-assistant sends through the existing scoped chat contract", async () => {
    const requests: Array<{ method: string; path: string; headers: Readonly<Record<string,string>>; body?: string }> = [];
    const client = new MobileAuthClient({ role: "user", storage: new MemoryMobileStore(), transport: async (next) => {
      requests.push(next);
      return { status: 200, body: { ok: true, mode: "conversation", conversation_id: "conversation-a", conversation_title: "Chat", user_message_id: "user-message-a", assistant_message_id: "assistant-message-a", reply: "أهلاً بيك 👋", model: "test-model" } };
    }});
    await client.acceptLoginResponse({ accessToken: "server.jwt", issuer: "oq-user-auth", audience: "oq-user-apps", subject: "user-a", expiresAt: new Date(Date.now() + 60_000).toISOString() });
    const result = await client.sendPersonalAssistantMessage("conversation-a", "مرحباً");
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.path).toBe("/api/user/chat");
    expect(requests[0]?.headers.Authorization).toBe("Bearer server.jwt");
    expect(requests[0]?.body).toContain('"mode":"conversation"');
    expect(result.data.assistant_message_id).toBe("assistant-message-a");
    expect(() => assertApiPathForRole("owner", USER_API.personalAssistantChat)).toThrow();
  });

  it("rejects every owner route from the user SDK before transport", async () => {
    const client = new MobileAuthClient({ role: "user", storage: new MemoryMobileStore() });
    await client.acceptLoginResponse({ accessToken: "server.jwt", issuer: "oq-user-auth", audience: "oq-user-apps", subject: "user-a", expiresAt: new Date(Date.now() + 60_000).toISOString() });
    await expect(client.request("POST", OWNER_API.killSwitch, { active: true }))
      .rejects.toMatchObject({ code: "USER_OWNER_ROUTE_FORBIDDEN" });
    expect(() => assertApiPathForRole("user", "/api/v1/owner/security/scan")).toThrow();
  });

  it("accepts only login tokens issued for the SDK realm and never trusts client-supplied MFA state", async () => {
    const client = new MobileAuthClient({ role: "user", storage: new MemoryMobileStore() });
    const session = await client.acceptLoginResponse({
      accessToken: "signed.jwt.token", issuer: "oq-user-auth", audience: "oq-user-apps",
      subject: "user-a", expiresAt: new Date(Date.now() + 60_000).toISOString(), mfaVerified: true
    });
    expect(session.mfaVerified).toBe(false);
    const ownerClient = new MobileAuthClient({ role: "owner", storage: new MemoryMobileStore() });
    await expect(ownerClient.acceptLoginResponse({
      accessToken: "signed.jwt.token", issuer: "oq-user-auth", audience: "oq-user-apps",
      subject: "user-a", expiresAt: new Date(Date.now() + 60_000).toISOString()
    })).rejects.toMatchObject({ code: "SESSION_SCOPE_MISMATCH" });
  });

  it("rejects a user-realm JWT on an owner route before touching D1", async () => {
    const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
    const token = [encode({ alg: "HS256", typ: "JWT" }), encode({
      iss: "oq-user-auth", aud: "oq-user-apps", sub: "user-a", tenant_id: "tenant-a",
      sid: "session-a", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 300,
    }), "AA"].join(".");
    const { db } = statementDb((sql) => { if (sql.includes("system_settings")) return { value_json: JSON.stringify({ mode: "free-only", paid_services_allowed: false, automatic_upgrades_allowed: false }) }; throw new Error("D1 must not be queried for a wrong issuer"); });
    const response = await dispatchP0ApiRequest(new Request("https://oqvarento.test/api/v1/owner/kill-switch", {
      method: "GET", headers: { Authorization: "Bearer " + token },
    }), fakeEnv(db, { OWNER_JWT_HS256_SECRET: "x".repeat(48) }));
    expect(response?.status).toBe(401);
    expect(await response?.json()).toMatchObject({ error: "jwt_issuer_audience_rejected" });
  });

  it("fails closed for user Sandbox and sends a server-issued JWT to the declared conversation API", async () => {
    let captured: { path: string; headers: Readonly<Record<string, string>> } | undefined;
    const client = new MobileAuthClient({
      role: "user",
      storage: new MemoryMobileStore(),
      allowSandbox: false,
      transport: async (request) => {
        captured = request;
        return { status: 200, body: { conversations: [] } };
      },
    });
    await expect(client.establishSandboxSession("user-a")).rejects.toMatchObject({ code: "LIVE_AUTH_REQUIRED" });
    await client.acceptLoginResponse({
      accessToken: "signed.jwt.token", issuer: "oq-user-auth", audience: "oq-user-apps",
      subject: "user-a", expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    const response = await client.listConversations();
    expect(response.status).toBe("LIVE");
    expect(captured?.path).toBe(USER_API.conversations);
    expect(captured?.headers.Authorization).toBe("Bearer signed.jwt.token");
    expect(captured?.headers["X-Client-Role"]).toBe("user");
  });

  it("performs mobile-user password login without Sandbox and persists the returned JWT session", async () => {
    const store = new MemoryMobileStore();
    let loginRequest: { path: string; headers: Readonly<Record<string, string>>; body?: string } | undefined;
    const client = new MobileAuthClient({
      role: "user",
      storage: store,
      allowSandbox: false,
      transport: async (request) => {
        if (request.path === "/api/user/auth/login") {
          loginRequest = request;
          return {
            status: 200,
            body: {
              ok: true,
              accessToken: "server.signed.jwt",
              issuer: "oq-user-auth",
              audience: "oq-user-apps",
              subject: "user-a",
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
            },
          };
        }
        return { status: 200, body: { conversations: [] } };
      },
    });
    const session = await client.loginWithPassword(" USER@example.test ", "correct-password");
    expect(session.accessToken).toBe("server.signed.jwt");
    expect(loginRequest?.path).toBe("/api/user/auth/login");
    expect(loginRequest?.headers.Authorization).toBeUndefined();
    expect(loginRequest?.body).toContain('"email":"user@example.test"');
    expect(await store.getItem("oq:user:session:v1")).toContain("server.signed.jwt");
  });

  it("rejects a valid user's JWT when attempting to read another user's conversation", async () => {
    const encode = (value: unknown) => btoa(JSON.stringify(value)).replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_");
    const secret = "user-jwt-secret-".repeat(3);
    const header = encode({ alg: "HS256", typ: "JWT" });
    const payload = encode({
      iss: "oq-user-auth", aud: "oq-user-apps", sub: "user-a", tenant_id: "tenant-a",
      sid: "session-a", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 300,
    });
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(header + "." + payload)));
    const token = header + "." + payload + "." + btoa(String.fromCharCode(...signature)).replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_");
    const { db } = statementDb((sql, params) => {
      if (sql.includes("FROM auth_sessions")) return {
        id: "user-a", email: "user-a@example.test", role: "member", tenant_id: "tenant-a",
        auth_session_id: "session-a", expires_at: future, issuer: "oq-user-auth", audience: "oq-user-apps",
      };
      if (sql.includes("FROM auth_trust_policies")) return {
        issuer: "oq-user-auth", audience: "oq-user-apps", allowed_algorithms_json: '["HS256"]',
        max_token_age_seconds: 900, clock_skew_seconds: 60, enabled: 1,
      };
      if (sql.includes("system_settings")) return { value_json: JSON.stringify({ mode: "free-only", paid_services_allowed: false, automatic_upgrades_allowed: false }) };
      if (sql.includes("SELECT id FROM conversations WHERE id=?")) {
        expect(params).toEqual(["conversation-owned-by-b", "tenant-a", "user-a"]);
        return null;
      }
      return null;
    });
    const response = await dispatchP0ApiRequest(new Request("https://oqvarento.test/api/v1/user/conversations/conversation-owned-by-b/messages", {
      method: "GET", headers: { Authorization: "Bearer " + token },
    }), fakeEnv(db, { USER_JWT_HS256_SECRET: secret }));
    expect(response?.status).toBe(404);
    expect(await response?.json()).toMatchObject({ error: "conversation_not_found" });
  });

  it("matches the RFC 6238 SHA-1 eight-digit test vector", async () => {
    const secret = new TextEncoder().encode("12345678901234567890");
    await expect(verifyTotp(secret, "94287082", 59_000)).resolves.toBe(1);
  });

  it("rejects mock or non-numeric TOTP text rather than granting local step-up", async () => {
    const { db } = statementDb();
    await expect(verifyOwnerStepUp(fakeEnv(db), principal, { type: "totp", code: "mock-2fa" }))
      .rejects.toMatchObject({ code: "totp_proof_invalid" });
  });

  it("rejects incomplete WebAuthn assertions instead of treating a challenge string as 2FA", async () => {
    const { db } = statementDb();
    await expect(verifyOwnerStepUp(fakeEnv(db), principal, { type: "webauthn", challengeId: "demo" }))
      .rejects.toMatchObject({ code: "webauthn_assertion_incomplete" });
  });

  it("matches the RFC 6238 SHA-1 eight-digit reference vector", async () => {
    const secret = new TextEncoder().encode("12345678901234567890");
    await expect(verifyTotp(secret, "94287082", 59_000)).resolves.toBe(1);
  });
});

describe("P0 billing deny-by-default", () => {
  it("blocks checkout and paid fallback while the billing kill lock is default-on", async () => {
    const { db } = statementDb((sql) => sql.includes("system_settings")
      ? { value_json: JSON.stringify({ mode: "free-only", paid_services_allowed: false, automatic_upgrades_allowed: false }) }
      : null);
    await expect(enforceCentralPolicy(fakeEnv(db), "/api/v1/billing/checkout"))
      .rejects.toMatchObject({ code: "billing_kill_lock_active", status: 423 });
    await expect(enforceCentralPolicy(fakeEnv(db), "/api/v1/provider/activate"))
      .rejects.toMatchObject({ code: "billing_kill_lock_active", status: 423 });
    await expect(enforceCentralPolicy(fakeEnv(db, { BILLING_KILL_LOCK: "true", ALLOW_PAID_FALLBACK: "true" }), "/api/v1/provider/fallback"))
      .rejects.toBeInstanceOf(P0PolicyError);
  });
});

describe("P0 signed repository approvals", () => {
  it("accepts a correctly signed, unexpired, project-bound one-time approval and audits the decision", async () => {
    const secret = "s".repeat(48);
    const row = baseSignedRow({ employee_agent_id: "employee-a" });
    const payload = JSON.stringify({
      project_id: "project-a",
      repo_url: "https://github.com/sotakofficial/OQ-VARENTO",
      branch: "feat/p0",
      commit_sha: "a".repeat(40),
      expires_at: row.expires_at,
    });
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload)));
    row.payload_sha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signed = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
    row.signature_b64 = btoa(String.fromCharCode(...signed));
    const { db, seen } = statementDb((sql) => {
      if (sql.includes("owner_step_up_sessions")) return { verified_until: future };
      if (sql.includes("repository_signed_approvals")) return row;
      if (sql.includes("JOIN manager_assignments")) return { project_id: "project-a", employee_id: "employee-a" };
      return null;
    });
    const response = await handleOwnerApprovalDecision(approvalRequest(), fakeEnv(db, {
      APPROVAL_HMAC_SECRET: secret, APPROVAL_HMAC_KEY_VERSION: "v1",
    }), principal);
    expect(response?.status).toBe(200);
    expect(await response?.json()).toMatchObject({ ok: true, consumed: true, execution: "not_dispatched" });
    expect(seen.some((sql) => sql.includes("SET used_at=?,consumed_at=?"))).toBe(true);
    expect(seen.some((sql) => sql.includes("INSERT INTO audit_logs"))).toBe(true);
  });

  it("rejects an invalid HMAC signature", async () => {
    const { db } = statementDb((sql) => sql.includes("owner_step_up_sessions") ? { verified_until: future }
      : sql.includes("repository_signed_approvals") ? baseSignedRow() : null);
    const response = await handleOwnerApprovalDecision(approvalRequest(), fakeEnv(db, {
      APPROVAL_HMAC_SECRET: "s".repeat(48), APPROVAL_HMAC_KEY_VERSION: "v1",
    }), principal);
    expect(response?.status).toBe(401);
    expect(await response?.json()).toMatchObject({ error: "signed_approval_signature_invalid" });
  });

  it("accepts a valid HMAC-SHA256 approval only for the exact five-field signed payload", async () => {
    const secret = "s".repeat(48);
    const payload = JSON.stringify({
      project_id: "project-a",
      repo_url: "https://github.com/sotakofficial/OQ-VARENTO",
      branch: "feat/p0",
      commit_sha: "a".repeat(40),
      expires_at: future,
    });
    const bytes = new TextEncoder().encode(payload);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, bytes));
    const toBase64 = (value: Uint8Array) => {
      let binary = "";
      for (const byte of value) binary += String.fromCharCode(byte);
      return btoa(binary);
    };
    const row = baseSignedRow({
      payload_sha256: Array.from(digest).map((byte) => byte.toString(16).padStart(2, "0")).join(""),
      signature_b64: toBase64(signature),
    });
    const { db } = statementDb((sql) => sql.includes("owner_step_up_sessions") ? { expires_at: future }
      : sql.includes("repository_signed_approvals") ? row
      : sql.includes("FROM projects p") ? { project_id: "project-a", employee_id: "employee-a" } : null);
    const response = await handleOwnerApprovalDecision(approvalRequest(), fakeEnv(db, {
      APPROVAL_HMAC_SECRET: secret, APPROVAL_HMAC_KEY_VERSION: "v1",
    }), principal);
    expect(response?.status).toBe(200);
    expect(await response?.json()).toMatchObject({ ok: true, consumed: true, decision: "approved" });
  });

  it("rejects an expired signed approval", async () => {
    const { db } = statementDb((sql) => sql.includes("owner_step_up_sessions") ? { verified_until: future }
      : sql.includes("repository_signed_approvals") ? baseSignedRow({ expires_at: "2020-01-01T00:00:00.000Z" }) : null);
    const response = await handleOwnerApprovalDecision(approvalRequest(), fakeEnv(db, {
      APPROVAL_HMAC_SECRET: "s".repeat(48), APPROVAL_HMAC_KEY_VERSION: "v1",
    }), principal);
    expect(response?.status).toBe(410);
  });

  it("rejects a previously consumed approval before checking its signature", async () => {
    const { db } = statementDb((sql) => sql.includes("owner_step_up_sessions") ? { verified_until: future }
      : sql.includes("repository_signed_approvals") ? baseSignedRow({ used_at: future }) : null);
    const response = await handleOwnerApprovalDecision(approvalRequest(), fakeEnv(db, {
      APPROVAL_HMAC_SECRET: "s".repeat(48), APPROVAL_HMAC_KEY_VERSION: "v1",
    }), principal);
    expect(response?.status).toBe(409);
    expect(await response?.json()).toMatchObject({ error: "signed_approval_replayed" });
  });

  it("rejects a commit SHA that differs from the signed binding", async () => {
    const { db } = statementDb((sql) => sql.includes("owner_step_up_sessions") ? { verified_until: future }
      : sql.includes("repository_signed_approvals") ? baseSignedRow() : null);
    const response = await handleOwnerApprovalDecision(approvalRequest({ commitSha: "b".repeat(40) }), fakeEnv(db, {
      APPROVAL_HMAC_SECRET: "s".repeat(48), APPROVAL_HMAC_KEY_VERSION: "v1",
    }), principal);
    expect(response?.status).toBe(409);
    expect(await response?.json()).toMatchObject({ error: "signed_approval_binding_changed" });
  });
});

describe("P0 global kill switch", () => {
  it("treats a KV kill marker as active even before the D1 update is visible", async () => {
    const { db } = statementDb((sql) => sql.includes("global_kill_state") ? { active: 0 } : null);
    const active = await isGlobalKillSwitchActive(fakeEnv(db, { GLOBAL_STATE: {
      async get() { return "1"; }, async put() {}, async delete() {}
    } }));
    expect(active).toBe(true);
  });

  it("requires owner step-up and the exact confirmation phrase to release the global kill switch", async () => {
    const { db } = statementDb((sql) => sql.includes("owner_step_up_sessions") ? { expires_at: future }
      : sql.includes("global_kill_state") ? { active: 1 } : null);
    let kvValue = "1";
    const env = fakeEnv(db, { GLOBAL_STATE: {
      async put(_key: string, value: string) { kvValue = value; },
      async get() { return kvValue; },
      async delete() { kvValue = "0"; },
    } });
    const denied = await handleOwnerKillSwitch(new Request("https://oqvarento.test/api/v1/owner/kill-switch", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: false, confirmation: "yes" }),
    }), env, principal);
    expect(denied?.status).toBe(400);
    expect(kvValue).toBe("1");
    const released = await handleOwnerKillSwitch(new Request("https://oqvarento.test/api/v1/owner/kill-switch", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: false, confirmation: "RELEASE GLOBAL KILL SWITCH", reason: "owner-authorized-release" }),
    }), env, principal);
    expect(released?.status).toBe(200);
    expect(await released?.json()).toMatchObject({ active: false, automaticResume: false, queues: "remain_cancelled" });
    expect(kvValue).toBe("0");
  });

  it("writes the D1 global state, sets KV immediately and cancels running and queued work", async () => {
    const seen: string[] = [];
    const { db } = statementDb((sql) => sql.includes("owner_step_up_sessions") ? { verified_until: future }
      : sql.includes("global_kill_state") ? { active: 0 } : null, seen);
    let kvValue = "0";
    const env = fakeEnv(db, { GLOBAL_STATE: {
      async put(_key: string, value: string) { kvValue = value; },
      async get() { return kvValue; },
      async delete() { kvValue = "0"; },
    } });
    const request = new Request("https://oqvarento.test/api/v1/owner/kill-switch", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: true, reason: "p0-test" }),
    });
    const response = await handleOwnerKillSwitch(request, env, principal);
    expect(response?.status).toBe(200);
    expect(await response?.json()).toMatchObject({ active: true, dispatchBlocked: true, billingKillLock: true });
    expect(kvValue).toBe("1");
    expect(seen.some((sql) => sql.includes("UPDATE agent_jobs SET status='cancelled'") && sql.includes("status IN ('queued','scheduled','running')"))).toBe(true);
    expect(seen.some((sql) => sql.includes("UPDATE agent_runs SET status='cancelled'"))).toBe(true);
    expect(seen.some((sql) => sql.includes("UPDATE tasks SET status='cancelled'"))).toBe(true);
    expect(seen.some((sql) => sql.includes("UPDATE browser_tasks SET task_state='cancelled'"))).toBe(true);
    expect(seen.some((sql) => sql.includes("UPDATE scheduled_posts SET post_state='cancelled'"))).toBe(true);
    expect(seen.some((sql) => sql.includes("UPDATE seo_indexing_jobs SET job_state='approval_required'"))).toBe(true);
    expect(seen.some((sql) => sql.includes("UPDATE agent_runtime_controls SET kill_switch_enabled=1") && sql.includes("WHERE tenant_id=?"))).toBe(true);
    expect(seen.some((sql) => sql.includes("INSERT INTO audit_logs"))).toBe(true);
  });
});

describe("P0 triple-key isolation", () => {
  it("requires tenant, project and employee identifiers", () => {
    expect(assertTripleScope({ tenant_id: "tenant-a", project_id: "project-a", employee_id: "employee-a" }).tenant_id).toBe("tenant-a");
    expect(() => assertTripleScope({ tenant_id: "tenant-a", project_id: "", employee_id: "employee-a" })).toThrow(IsolationViolation);
  });

  it("rejects a record with any cross-tenant, cross-project or cross-employee key", () => {
    const scope = { tenant_id: "tenant-a", project_id: "project-a", employee_id: "employee-a" };
    expect(() => assertScopedRecord({ ...scope, value: "private" }, scope)).not.toThrow();
    expect(() => assertScopedRecord({ ...scope, project_id: "project-b" }, scope)).toThrow(IsolationViolation);
  });

  it("adds the real D1 employee/project scope to memory queries and rejects OR bypasses", () => {
    const scope = { tenant_id: "tenant-a", project_id: "project-a", employee_id: "employee-a" };
    const guarded = scopedSql("employee_memory_events", "SELECT id,project_id,employee_agent_id FROM employee_memory_events WHERE event_type=? ORDER BY created_at DESC LIMIT 10", scope);
    expect(guarded.sql).toContain("(event_type=?) AND (tenant_id=? AND project_id=? AND employee_agent_id=?)");
    expect(guarded.params).toEqual(["tenant-a", "project-a", "employee-a"]);
    expect(() => scopedSql("employee_memory_events", "SELECT * FROM employee_memory_events WHERE tenant_id=? OR 1=1", scope)).toThrow(IsolationViolation);
    const guardedMemory = scopedSql("employee_memories", "SELECT id,project_id,employee_agent_id FROM employee_memories WHERE id=?", scope);
    expect(guardedMemory.sql).toContain("(id=?) AND (tenant_id=? AND project_id=? AND employee_agent_id=?)");
    expect(guardedMemory.params).toEqual(["tenant-a", "project-a", "employee-a"]);
  });

  it("binds all three scope keys into allowlisted employee-memory SQL", () => {
    const scope = { tenant_id: "tenant-a", project_id: "project-a", employee_id: "employee-a" };
    const query = scopedSql("employee_memory_events", "SELECT id,tenant_id,project_id,employee_agent_id FROM employee_memory_events WHERE id=?", scope);
    expect(query.sql).toContain("tenant_id=? AND project_id=? AND employee_agent_id=?");
    expect(query.params).toEqual(["tenant-a", "project-a", "employee-a"]);
  });

  it("requires a real tenant/project/employee assignment before project-scoped employee work", async () => {
    const { db } = statementDb((sql) => sql.includes("JOIN manager_assignments")
      ? { project_id: "project-a", employee_id: "employee-a" } : null);
    await expect(assertProjectEmployeeMembership(db as never, {
      tenant_id: "tenant-a", project_id: "project-a", employee_id: "employee-a",
    })).resolves.toBeUndefined();
    const { db: deniedDb } = statementDb(() => null);
    await expect(assertProjectEmployeeMembership(deniedDb as never, {
      tenant_id: "tenant-a", project_id: "project-b", employee_id: "employee-a",
    })).rejects.toMatchObject({ code: "project_employee_membership_denied" });
  });
});
