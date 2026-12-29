import { describe, expect, it } from "vitest";
import { dispatchP0ApiRequest } from "../../cloudflare/src/routes/p0-router";
import type { P0Env } from "../../cloudflare/src/middleware/policy-and-auth";
import { MobileAuthClient, MemoryMobileStore } from "../../packages/sdk/src/mobile-auth-client";

const secret = "owner-test-secret-which-is-at-least-32-bytes";
const tenantId = "tenant-owner-a";
const userId = "owner-user-a";
const future = new Date(Date.now() + 300_000).toISOString();
const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
async function makeToken(role = "owner") {
  const now = Math.floor(Date.now() / 1000);
  const head = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({ iss: "oq-owner-auth", aud: "oq-owner-apps", sub: userId, tenant_id: tenantId, sid: "owner-session-a", iat: now, exp: now + 600 });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(head + "." + payload)));
  const sig = btoa(String.fromCharCode(...signature)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return { token: head + "." + payload + "." + sig, role };
}
function fakeEnv(role = "owner", withStepUp = false) {
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const DB = {
    prepare(sql: string) {
      let params: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) { params = values; return statement; },
        async first<T>() {
          if (sql.includes("FROM auth_sessions")) return { id: userId, email: "owner@example.test", role, tenant_id: tenantId, auth_session_id: "owner-session-a", expires_at: future, issuer: "oq-owner-auth", audience: "oq-owner-apps" } as T;
          if (sql.includes("FROM auth_trust_policies")) return { issuer: "oq-owner-auth", audience: "oq-owner-apps", allowed_algorithms_json: '["HS256"]', max_token_age_seconds: 900, clock_skew_seconds: 60, enabled: 1 } as T;
          if (sql.includes("FROM owner_step_up_sessions")) return (withStepUp ? { expires_at: future } : null) as T | null;
          if (sql.includes("FROM global_kill_state")) return { active: 0 } as T;
          if (sql.includes("FROM agent_runtime_controls")) return { tenant_id: tenantId, kill_switch_enabled: 0, max_parallel_agents: 3 } as T;
          if (sql.includes("FROM tasks WHERE id=? AND tenant_id=?")) return { id: "task-a" } as T;
          if (sql.includes("FROM agent_jobs WHERE tenant_id=? AND task_id=?")) return null as T | null;
          if (sql.includes("FROM system_settings")) return { value_json: JSON.stringify({ mode: "free-only", paid_services_allowed: false, automatic_upgrades_allowed: false }) } as T;
          return null;
        },
        async all<T>() { return { results: [] as T[] }; },
        async run() { calls.push({ sql, params }); return { success: true, meta: { changes: 1 } }; },
      };
      return statement;
    },
    async batch(statements: Array<{ run(): Promise<unknown> }>) { return Promise.all(statements.map((statement) => statement.run())); },
  };
  return { env: { DB, OWNER_JWT_HS256_SECRET: secret, GLOBAL_STATE: { async get() { return null; } }, AI: { async run() { return { choices: [{ message: { content: "سأراجع الطلب ضمن صلاحيات المالك." } }] }; } } } as unknown as P0Env, calls };
}
async function ownerRequest(path: string, method: string, body?: unknown, role = "owner", withStepUp = false) {
  const signed = await makeToken(role);
  const fixture = fakeEnv(role, withStepUp);
  const response = await dispatchP0ApiRequest(new Request("https://oqvarento.test" + path, {
    method,
    headers: { Authorization: "Bearer " + signed.token, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }), fixture.env);
  return { response, ...fixture };
}

describe("mobile-admin Owner AI CEO security", () => {
  it("rejects requests without a Bearer JWT", async () => {
    const fixture = fakeEnv();
    const response = await dispatchP0ApiRequest(new Request("https://oqvarento.test/api/v1/owner/ceo-chat", { method: "POST", body: JSON.stringify({ content: "test" }) }), fixture.env);
    expect(response?.status).toBe(401);
    expect(fixture.calls).toHaveLength(0);
  });

  it("rejects CEO chat without server-verified 2FA and appends an audit record", async () => {
    const { response, calls } = await ownerRequest("/api/v1/owner/ceo-chat", "POST", { content: "review this change" }, "owner", false);
    expect(response?.status).toBe(403);
    expect(calls.some((call) => call.params.includes("owner_ceo_chat_rejected"))).toBe(true);
  });

  it("accepts CEO command intake only after server 2FA and stores a content hash, not raw text", async () => {
    const content = "review the tenant's security posture";
    const { response, calls } = await ownerRequest("/api/v1/owner/ceo-chat", "POST", { content }, "owner", true);
    expect(response?.status).toBe(201);
    const payload = await response?.json() as { accepted: boolean; assistantReply: string; auditId: string };
    expect(payload.accepted).toBe(true);
    expect(payload.assistantReply).toContain("سأراجع الطلب");
    const auditCall = calls.find((call) => call.sql.includes("owner_ceo_chat_message_received"));
    expect(auditCall).toBeTruthy();
    const details = String(auditCall?.params[auditCall.params.length - 1] || "");
    expect(details).toContain("content_sha256");
    expect(details).not.toContain(content);
  });

  it("rejects non-owner membership with 403 and appends an audit record", async () => {
    const { response, calls } = await ownerRequest("/api/v1/owner/p0-gates", "GET", undefined, "agent", false);
    expect(response?.status).toBe(403);
    expect(calls.some((call) => call.sql.includes("owner_role_access_rejected"))).toBe(true);
    expect(calls.some((call) => call.params.some((value) => typeof value === "string" && value.includes('"actor_role":"agent"')))).toBe(true);
  });

  it("queues a task using tenant and actor taken from the verified JWT principal", async () => {
    const { response, calls } = await ownerRequest("/api/v1/owner/dispatch", "POST", {
      taskId: "task-a", idempotencyKey: "request:123456789012", jobType: "research", estimatedNeurons: 10,
    }, "owner", true);
    expect(response?.status).toBe(202);
    const payload = await response?.json() as { status: string; tenantId: string; taskId: string };
    expect(payload).toMatchObject({ status: "QUEUED", tenantId, taskId: "task-a" });
    const insert = calls.find((call) => call.sql.includes("INSERT INTO agent_jobs"));
    expect(insert?.params).toContain(tenantId);
    expect(insert?.params).toContain(userId);
  });

  it("rejects a tenant override on the D1 dispatch endpoint and keeps JWT tenant authoritative", async () => {
    const { response, calls } = await ownerRequest("/api/v1/owner/dispatch", "POST", {
      tenantId: "tenant-b", taskId: "task-a", idempotencyKey: "request:123456789012", jobType: "research", estimatedNeurons: 10,
    }, "owner", true);
    expect(response?.status).toBe(403);
    expect((await response?.json()) as { error: string }).toMatchObject({ error: "tenant_mismatch" });
    expect(calls.some((call) => call.sql.includes("INSERT INTO agent_jobs"))).toBe(false);
  });

  it("rejects D1 dispatch without fresh owner Step-up before touching the queue", async () => {
    const { response, calls } = await ownerRequest("/api/v1/owner/dispatch", "POST", {
      taskId: "task-a", idempotencyKey: "request:123456789012", jobType: "research", estimatedNeurons: 10,
    }, "owner", false);
    expect(response?.status).toBe(403);
    expect(calls.some((call) => call.sql.includes("INSERT INTO agent_jobs"))).toBe(false);
  });

  it("rejects cross-tenant CEO chat payloads after authentication", async () => {
    const { response, calls } = await ownerRequest("/api/v1/owner/ceo-chat", "POST", { content: "cross tenant", tenantId: "tenant-b" }, "owner", true);
    expect(response?.status).toBe(403);
    expect((await response?.json()) as { error: string }).toMatchObject({ error: "tenant_mismatch" });
    expect(calls.some((call) => call.sql.includes("owner_ceo_chat_message_received"))).toBe(false);
  });

  it("activates the agent kill switch only for the authenticated tenant and appends audit", async () => {
    const { response, calls } = await ownerRequest("/api/v1/owner/kill-switch", "POST", { active: true, scope: "agent", reason: "incident" }, "owner", true);
    expect(response?.status).toBe(200);
    const update = calls.find((call) => call.sql.includes("UPDATE agent_runtime_controls"));
    expect(update?.params).toContain(tenantId);
    expect(calls.some((call) => call.params.includes("tenant_agent_kill_switch_activated"))).toBe(true);
  });

  it("fails closed for project kill switch when no project-scoped runtime control exists", async () => {
    const { response } = await ownerRequest("/api/v1/owner/kill-switch", "POST", { active: true, scope: "project", reason: "incident" }, "owner", true);
    expect(response?.status).toBe(409);
    expect((await response?.json()) as { error: string }).toMatchObject({ error: "project_kill_switch_requires_project_runtime_schema" });
  });
  it("does not allow owner Sandbox sessions or mock API fallback", async () => {
    const client = new MobileAuthClient({ role: "owner", storage: new MemoryMobileStore() });
    await expect(client.establishSandboxSession("local-owner")).rejects.toMatchObject({ code: "OWNER_LIVE_AUTH_REQUIRED" });
    await client.acceptSession({ accessToken: "not-verified-here", issuer: "oq-owner-auth", audience: "oq-owner-apps", subject: "owner-a", expiresAt: future, mfaVerified: false });
    await expect(client.request("GET", "/api/v1/owner/p0-gates")).rejects.toMatchObject({ code: "OWNER_LIVE_AUTH_REQUIRED" });
  });

  it("returns the five server-evaluated P0 gate statuses for an authenticated owner", async () => {
    const { response } = await ownerRequest("/api/v1/owner/p0-gates", "GET", undefined, "owner", false);
    expect(response?.status).toBe(200);
    const payload = await response?.json() as { gates: Array<{ gate: number; decision: string }>; gates_status: string };
    expect(payload.gates.map((gate) => gate.gate)).toEqual([1, 2, 3, 4, 5]);
    expect(payload.gates[0]?.decision).toBe("PASS");
    expect(payload.gates_status).toBe("HOLD");
  });

});