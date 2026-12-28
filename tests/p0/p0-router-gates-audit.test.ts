import assert from "node:assert/strict";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { evaluateP0TrainingGates, type AuditLogEntry } from "../../cloudflare/src/routes/p0-router";

async function simulateSaveMessageRoute(params: {
  authHeader: string | null;
  body: { tenantId?: string; content: string; sandbox?: boolean; actorRole?: "owner" | "ceo" | "agent" | "external_tool" };
  appendAuditLog: (entry: AuditLogEntry) => Promise<void>;
  saveMessage: (msg: { tenantId: string; userId: string; content: string }) => Promise<{ id: string }>;
}) {
  const hasVerifiedJwt = Boolean(params.authHeader && params.authHeader.startsWith("Bearer "));
  const session = hasVerifiedJwt
    ? { tenantId: "tenant-1", userId: "user-1", role: params.body.actorRole ?? ("owner" as const) }
    : { tenantId: "tenant-1", userId: "anonymous", role: params.body.actorRole ?? ("agent" as const) };
  const gateResult = evaluateP0TrainingGates({
    tenantId: session.tenantId, requestTenantId: params.body.tenantId ?? session.tenantId,
    userId: session.userId, actorRole: session.role, hasVerifiedJwt,
    sandboxRequested: Boolean(params.body.sandbox), killSwitchScope: "none",
  });
  await params.appendAuditLog(gateResult.auditEntry);
  if (gateResult.overallDecision === "HOLD" && gateResult.gates[0]?.decision === "HOLD") {
    return { status: 403, payload: { ok: false, gates_status: "HOLD" as const, gates: gateResult.gates, audit_log: gateResult.auditEntry } };
  }
  const saved = await params.saveMessage({ tenantId: session.tenantId, userId: session.userId, content: params.body.content });
  return { status: 200, payload: { ok: gateResult.overallDecision === "PASS", message_id: saved.id,
    gates_status: gateResult.overallDecision, gates: gateResult.gates, audit_log: gateResult.auditEntry } };
}

function requireAuditEntry(entry: AuditLogEntry | undefined): asserts entry is AuditLogEntry {
  if (entry === undefined) {
    throw new Error("Expected audit log entry to be recorded");
  }
}

describe("p0-router — HOLD, 403, and audit_log on missing JWT, Sandbox, and tenant mismatch", () => {
  const appendAuditLog = vi.fn(async (_entry: AuditLogEntry) => {});
  const saveMessage = vi.fn(async (_msg: { tenantId: string; userId: string; content: string }) => ({ id: "msg_should_not_save" }));
  beforeEach(() => { appendAuditLog.mockClear(); saveMessage.mockClear(); });

  it("يرجع HOLD و403 ويحفظ audit_log عند غياب JWT", async () => {
    const res = await simulateSaveMessageRoute({ authHeader: null, body: { content: "نفّذ أمر النشر", actorRole: "owner" }, appendAuditLog, saveMessage });
    expect(res.status).toBe(403);
    expect(res.payload.gates_status).toBe("HOLD");
    expect(res.payload.gates[0]!).toMatchObject({ gate: 1, decision: "HOLD", reason: "MISSING_OR_INVALID_JWT" });
    expect(appendAuditLog).toHaveBeenCalledTimes(1);
    const rawEntry = appendAuditLog.mock.calls[0]?.[0];
    requireAuditEntry(rawEntry);
    const loggedEntry = rawEntry;

    expect(loggedEntry.overall_decision).toBe("HOLD");
    expect(loggedEntry.audit_id).toMatch(/^aud_/);
    expect(res.payload.audit_log.audit_id).toBe(loggedEntry.audit_id);
    expect(saveMessage).not.toHaveBeenCalled();
  });

  it("يرجع HOLD و403 ويحفظ audit_log عند تفعيل Sandbox حتى مع JWT", async () => {
    const res = await simulateSaveMessageRoute({ authHeader: "Bearer valid-test-jwt", body: { content: "تجربة Sandbox", sandbox: true, actorRole: "owner" }, appendAuditLog, saveMessage });
    expect(res.status).toBe(403);
    expect(res.payload.gates_status).toBe("HOLD");
    const gate0 = res.payload.gates.at(0);
    expect(gate0).toBeDefined();
    expect(gate0).toMatchObject({
      gate: 1,
      decision: "HOLD",
      reason: "SANDBOX_FORBIDDEN",
    });
    expect(appendAuditLog).toHaveBeenCalledTimes(1);
    const call0 = appendAuditLog.mock.calls.at(0);
    expect(call0).toBeDefined();
    const loggedEntry = call0?.[0];
    if (!loggedEntry) {
      throw new Error("Expected audit log entry to be recorded");
    }
    expect(loggedEntry.overall_decision).toBe("HOLD");
    expect(saveMessage).not.toHaveBeenCalled();
  });

  it("evaluateP0TrainingGates يثبت overallDecision = HOLD عند أي فشل في Gate 1", () => {
    const out = evaluateP0TrainingGates({ tenantId: "tenant-1", requestTenantId: "tenant-1", userId: "user-1",
      actorRole: "ceo", hasVerifiedJwt: false, sandboxRequested: true });
    expect(out.overallDecision).toBe("HOLD");
    const gate0 = out.auditEntry.gates.at(0);
    expect(gate0).toBeDefined();
    expect(gate0!.decision).toBe("HOLD");
    expect(out.auditEntry.timestamp).toBeTruthy();
  });

  it("يرجع HOLD و403 ويحفظ audit_log عند اختلاف tenantId بين الطلب وJWT", async () => {
    const res = await simulateSaveMessageRoute({
      authHeader: "Bearer valid-tenant-1-jwt",
      body: { tenantId: "tenant-2-cross-attempt", content: "محاولة قراءة أو إرسال داخل مستأجر آخر", actorRole: "owner" },
      appendAuditLog, saveMessage,
    });
    expect(res.status).toBe(403);
    expect(res.payload.gates_status).toBe("HOLD");
    const gate0 = res.payload.gates.at(0);
    expect(gate0).toBeDefined();
    expect(gate0).toMatchObject({
      gate: 1,
      decision: "HOLD",
      reason: "TENANT_MISMATCH",
    });
    expect(appendAuditLog).toHaveBeenCalledTimes(1);
    const call0 = appendAuditLog.mock.calls.at(0);
    expect(call0).toBeDefined();
    const loggedEntry = call0?.[0];
    expect(loggedEntry).toBeDefined();
    expect(loggedEntry?.overall_decision).toBe("HOLD");
    expect(loggedEntry.tenant_id).toBe("tenant-1");
    expect(loggedEntry.audit_id).toMatch(/^aud_/);
    expect(res.payload.audit_log.audit_id).toBe(loggedEntry.audit_id);
    expect(saveMessage).not.toHaveBeenCalled();
  });
});
