import { describe, expect, it, vi } from "vitest";
import { CHANNEL_GATE_CRITERIA, PASS_HOLD_CHECKLIST_ID, executeGatedChannelAction } from "../../packages/channels/src/gates/passHoldGate";
import { createD1ChannelGateSecurity, executeServerGatedChannelAction } from "../../packages/channels/src/gates/passHoldGateD1";
import type { ChannelGateAuditEvent, ChannelReviewerPrincipal, GatedActionRequest, PassHoldGateRecord } from "../../packages/channels/src/gates/passHoldGate";

const scope = { tenant_id: "tenant-a", project_id: "project-a", employee_agent_id: "employee-a" };
const primary: ChannelReviewerPrincipal = { user_id: "reviewer-a", tenant_id: "tenant-a", auth_session_id: "session-a" };
const secondary: ChannelReviewerPrincipal = { user_id: "reviewer-b", tenant_id: "tenant-a", auth_session_id: "session-b" };

function gate(overrides: Partial<PassHoldGateRecord> = {}): PassHoldGateRecord {
  return {
    checklist_id: PASS_HOLD_CHECKLIST_ID, gate_status: "PASS", audit_ref: "audit:channel:server-1",
    reviewed_at: "2026-12-28T00:00:00.000Z", reviewed_by: primary.user_id,
    four_eyes_reviewer_id: secondary.user_id, notes_closed: true,
    items: CHANNEL_GATE_CRITERIA.map((item) => ({ criterion_id: item.id, passed: true, evidence_ref: "evidence:" + item.id })),
    ...overrides
  };
}

function database(validSessions = new Set(["session-a", "session-b"])) {
  const writes: unknown[] = [];
  const db = {
    prepare(sql: string) {
      let values: unknown[] = [];
      return {
        bind(...args: unknown[]) { values = args; return this; },
        async first() {
          const sessionId = String(values[2]);
          return validSessions.has(sessionId) ? { auth_session_id: sessionId } : null;
        },
        async run() { writes.push({ sql, values }); return { meta: { changes: 1 } }; }
      };
    }
  };
  return { db, writes };
}

function request(security: ReturnType<typeof createD1ChannelGateSecurity>, overrides: Partial<GatedActionRequest<{ title: string }>> = {}): GatedActionRequest<{ title: string }> {
  return {
    action: "publish", scope, payload: { title: "Approved" }, gate: gate(),
    reviewers: { primary, secondary },
    verifyReviewer: security.verifyReviewer,
    writeAudit: security.writeAudit,
    ...overrides
  };
}

describe("Server-side Pass/Hold and 4-Eyes boundary", () => {
  it("verifies two live owner sessions and durably records audit_ref before execution", async () => {
    const { db, writes } = database();
    const execute = vi.fn(async () => "published");
    const result = await executeServerGatedChannelAction(db as never, {
      action: "publish", scope, payload: { title: "Approved" }, gate: gate(),
      reviewers: { primary, secondary }
    }, execute);
    expect(result).toMatchObject({ gate_status: "PASS", executed: true, audit_ref: "audit:channel:server-1" });
    expect(writes).toHaveLength(1);
    const write = writes[0] as { sql: string; values: unknown[] };
    expect(write.sql).toContain("INSERT INTO channel_gate_review_audit");
    expect(write.values).toContain("session-a");
    expect(write.values).toContain("session-b");
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("holds when either reviewer session is not active in the authoritative server store", async () => {
    const { db } = database(new Set(["session-a"]));
    const security = createD1ChannelGateSecurity(db as never);
    const execute = vi.fn(async () => "published");
    const result = await executeGatedChannelAction(request(security), execute);
    expect(result.gate_status).toBe("HOLD");
    expect(result.executed).toBe(false);
    expect(result.reason_codes).toContain("SECONDARY_REVIEWER_SESSION_INVALID");
    expect(execute).not.toHaveBeenCalled();
  });

  it("rejects spoofed reviewer ids and reuse of the same session", async () => {
    const { db } = database();
    const security = createD1ChannelGateSecurity(db as never);
    const execute = vi.fn(async () => "published");
    const spoofed = await executeGatedChannelAction(request(security, {
      gate: gate({ reviewed_by: "attacker" })
    }), execute);
    expect(spoofed.gate_status).toBe("HOLD");
    expect(spoofed.reason_codes).toContain("PRIMARY_REVIEWER_IDENTITY_MISMATCH");
    const reused = await executeGatedChannelAction(request(security, {
      reviewers: { primary, secondary: { ...secondary, auth_session_id: primary.auth_session_id } }
    }), execute);
    expect(reused.gate_status).toBe("HOLD");
    expect(reused.reason_codes).toContain("FOUR_EYES_SESSION_NOT_INDEPENDENT");
    expect(execute).not.toHaveBeenCalled();
  });

  it("fails closed if permanent audit_ref storage rejects the append", async () => {
    const { db } = database();
    const security = createD1ChannelGateSecurity(db as never);
    const execute = vi.fn(async () => "published");
    const result = await executeGatedChannelAction(request(security, {
      writeAudit: vi.fn(async (_event: ChannelGateAuditEvent) => { throw new Error("D1 unavailable"); })
    }), execute);
    expect(result.gate_status).toBe("HOLD");
    expect(result.reason_codes).toContain("GATE_AUDIT_WRITE_FAILED");
    expect(execute).not.toHaveBeenCalled();
  });
});
