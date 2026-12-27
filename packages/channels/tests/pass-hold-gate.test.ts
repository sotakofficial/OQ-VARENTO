import { describe, expect, it, vi } from "vitest";
import {
  CHANNEL_GATE_CRITERIA,
  PASS_HOLD_CHECKLIST_ID,
  createGatedChannelActionHandlers,
  executeGatedChannelAction,
  type ChannelGateAuditEvent,
  type GatedChannelActionContext,
  type GatedActionRequest,
  type PassHoldGateRecord
} from "../src/gates/passHoldGate";

const scope = {
  tenant_id: "tenant-a",
  project_id: "project-a",
  employee_agent_id: "employee-a"
};

function completeGate(overrides: Partial<PassHoldGateRecord> = {}): PassHoldGateRecord {
  return {
    checklist_id: PASS_HOLD_CHECKLIST_ID,
    gate_status: "PASS",
    audit_ref: "audit:channel:0001",
    reviewed_at: "2026-12-27T18:00:00.000Z",
    reviewed_by: "reviewer-primary",
    four_eyes_reviewer_id: "reviewer-independent",
    notes_closed: true,
    items: CHANNEL_GATE_CRITERIA.map((criterion) => ({
      criterion_id: criterion.id,
      passed: true,
      evidence_ref: "evidence:" + criterion.id
    })),
    ...overrides
  };
}

function request(overrides: Partial<GatedActionRequest<{ title: string }>> = {}): GatedActionRequest<{ title: string }> {
  return {
    action: "publish",
    scope,
    payload: { title: "Approved content" },
    gate: completeGate(),
    reviewers: {
      primary: { user_id: "reviewer-primary", tenant_id: "tenant-a", auth_session_id: "session-primary" },
      secondary: { user_id: "reviewer-independent", tenant_id: "tenant-a", auth_session_id: "session-secondary" }
    },
    verifyReviewer: vi.fn(async () => true),
    writeAudit: vi.fn(async (_event: ChannelGateAuditEvent) => {}),
    ...overrides
  };
}

describe("P1-1 Pass/Hold channel gate", () => {
  it("blocks execution when gate_status is HOLD, even if all checklist evidence passes", async () => {
    const execute = vi.fn(async () => "published");
    const result = await executeGatedChannelAction(
      request({ gate: completeGate({ gate_status: "HOLD" }) }),
      execute
    );
    expect(result.gate_status).toBe("HOLD");
    expect(result.executed).toBe(false);
    expect(result.reason_codes).toContain("GATE_STATUS_HOLD");
    expect(execute).not.toHaveBeenCalled();
  });

  it("rejects missing 4-Eyes review and blocks execution", async () => {
    const execute = vi.fn(async () => "published");
    const result = await executeGatedChannelAction(
      request({ gate: completeGate({ four_eyes_reviewer_id: "" }) }),
      execute
    );
    expect(result.gate_status).toBe("HOLD");
    expect(result.executed).toBe(false);
    expect(result.reason_codes).toContain("FOUR_EYES_REVIEWER_MISSING");
    expect(execute).not.toHaveBeenCalled();
  });

  it("rejects a non-independent second reviewer", async () => {
    const execute = vi.fn(async () => "published");
    const result = await executeGatedChannelAction(
      request({ gate: completeGate({ four_eyes_reviewer_id: "reviewer-primary" }) }),
      execute
    );
    expect(result.gate_status).toBe("HOLD");
    expect(result.reason_codes).toContain("FOUR_EYES_REVIEWER_NOT_INDEPENDENT");
    expect(execute).not.toHaveBeenCalled();
  });

  it("executes only when all nine criteria, evidence, closed notes, audit, and independent review pass", async () => {
    const execute = vi.fn(async (context: GatedChannelActionContext<{ title: string }>) => ({
      action: context.action,
      scope: context.scope,
      title: context.payload.title
    }));
    const audit = vi.fn(async (_event: ChannelGateAuditEvent) => {});
    const result = await executeGatedChannelAction(request({ writeAudit: audit }), execute);
    expect(result.gate_status).toBe("PASS");
    expect(result.executed).toBe(true);
    expect(result.result).toEqual({ action: "publish", scope, title: "Approved content" });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(audit).toHaveBeenCalledTimes(1);
    expect(audit.mock.calls[0]?.[0].scope).toEqual(scope);
  });

  it("fails closed when audit persistence fails", async () => {
    const execute = vi.fn(async () => "published");
    const result = await executeGatedChannelAction(
      request({ writeAudit: vi.fn(async () => { throw new Error("audit unavailable"); }) }),
      execute
    );
    expect(result.gate_status).toBe("HOLD");
    expect(result.reason_codes).toContain("GATE_AUDIT_WRITE_FAILED");
    expect(execute).not.toHaveBeenCalled();
  });

  it("blocks when any criterion fails or its evidence is missing", async () => {
    for (const criterion of CHANNEL_GATE_CRITERIA) {
      const execute = vi.fn(async () => "published");
      const items = completeGate().items.map((item) =>
        item.criterion_id === criterion.id ? { ...item, passed: false, evidence_ref: "" } : item
      );
      const result = await executeGatedChannelAction(
        request({ gate: completeGate({ items }) }),
        execute
      );
      expect(result.gate_status).toBe("HOLD");
      expect(result.reason_codes).toContain("CHECKLIST_ITEM_FAILED_" + criterion.id);
      expect(result.reason_codes).toContain("CHECKLIST_ITEM_EVIDENCE_MISSING_" + criterion.id);
      expect(execute).not.toHaveBeenCalled();
    }
  });

  it("requires all three isolation keys before writing audit or executing", async () => {
    const audit = vi.fn(async (_event: ChannelGateAuditEvent) => {});
    const execute = vi.fn(async () => "scheduled");
    const result = await executeGatedChannelAction(
      request({ scope: { tenant_id: "tenant-a", project_id: "", employee_agent_id: "employee-a" }, writeAudit: audit }),
      execute
    );
    expect(result.gate_status).toBe("HOLD");
    expect(result.executed).toBe(false);
    expect(result.reason_codes).toContain("TRIPLE_SCOPE_INVALID_PROJECT_ID");
    expect(audit).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it.each(["schedule", "publish", "monetization_request"] as const)(
    "routes %s through the same Pass/Hold enforcement boundary",
    async (action) => {
      const handlerCalls = vi.fn(async (context: GatedChannelActionContext<{ title: string }>) => context.action);
      const handlers = createGatedChannelActionHandlers({
        schedule: handlerCalls,
        publish: handlerCalls,
        monetization_request: handlerCalls
      });
      const audit = vi.fn(async (_event: ChannelGateAuditEvent) => {});
      const result = await handlers[action]({
        scope,
        payload: { title: "Approved content" },
        gate: completeGate(),
        reviewers: {
          primary: { user_id: "reviewer-primary", tenant_id: "tenant-a", auth_session_id: "session-primary" },
          secondary: { user_id: "reviewer-independent", tenant_id: "tenant-a", auth_session_id: "session-secondary" }
        },
        verifyReviewer: vi.fn(async () => true),
        writeAudit: audit
      });
      expect(result.gate_status).toBe("PASS");
      expect(result.executed).toBe(true);
      expect(result.result).toBe(action);
      expect(handlerCalls).toHaveBeenCalledTimes(1);
      expect(handlerCalls.mock.calls[0]?.[0].scope).toEqual(scope);
    }
  );

  it("requires closed notes and a complete audit reference", async () => {
    const execute = vi.fn(async () => "published");
    const result = await executeGatedChannelAction(
      request({ gate: completeGate({ notes_closed: false, audit_ref: "" }) }),
      execute
    );
    expect(result.gate_status).toBe("HOLD");
    expect(result.reason_codes).toContain("REVIEW_NOTES_OPEN");
    expect(result.reason_codes).toContain("AUDIT_REF_MISSING");
    expect(execute).not.toHaveBeenCalled();
  });
});
