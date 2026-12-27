import { describe, expect, it } from "vitest";
import { toSafeRiskEvent, toSafeWorkspaceRun, toSafeWorkspaceAssignment, checkRegistryIntegrity, riskActionLabel } from "../../packages/owner-assistant/src/control-plane-view-model";

describe("owner control-plane safe view models", () => {
  it("maps only allowlisted audit fields and never returns secret payloads", () => {
    const event = toSafeRiskEvent({
      id: "evt-1", event_type: "owner_approval_signature_invalid", resource_type: "approval",
      resource_id: "approval-1", created_at: "2026-12-27T10:00:00.000Z",
      details_json: '{"password":"must-not-leak"}', stack: "private stack"
    } as never);
    expect(event?.severity).toBe("critical");
    expect(event?.evidenceSha256State).toBe("not_attached");
    expect(event && Object.keys(event).sort()).toEqual([
      "createdAt", "employeeAgentId", "employeeName", "eventType", "evidenceSha256State", "id", "impact", "projectId", "projectName", "recommendation",
      "resourceId", "resourceType", "severity", "sourceState"
    ].sort());
    expect(JSON.stringify(event)).not.toContain("must-not-leak");
    expect(riskActionLabel(event!)).toContain("عزل");
  });

  it("includes employee and project labels only when both scope identifiers exist", () => {
    const event = toSafeRiskEvent({
      id: "evt-scope", event_type: "agent_scope_mismatch", resource_type: "task",
      resource_id: "task-1", created_at: "2026-12-27T10:00:00.000Z",
      project_id: "project-1", project_name: "Project A",
      employee_agent_id: "emp-023", employee_name: "EMP-023", scope_verified: true
    });
    expect(event?.projectId).toBe("project-1");
    expect(event?.employeeAgentId).toBe("emp-023");
    expect(event?.impact).toContain("تجاوز");
    const incomplete = toSafeRiskEvent({
      id: "evt-partial", event_type: "failed", resource_type: "task",
      created_at: "2026-12-27T10:00:00.000Z", employee_agent_id: "emp-023"
    });
    expect(incomplete?.employeeAgentId).toBeNull();
    expect(incomplete?.projectId).toBeNull();
  });

  it("rejects incomplete or malformed audit records", () => {
    expect(toSafeRiskEvent({ id: "x", event_type: "failed" })).toBeNull();
    expect(toSafeRiskEvent({ id: "x", event_type: "failed", resource_type: "job", created_at: "not-a-date" })).toBeNull();
  });

  it("detects employee/protection registry collisions without mutating either registry", () => {
    expect(checkRegistryIntegrity(
      Array.from({ length: 22 }, (_, index) => "EMP-" + String(index + 1).padStart(3, "0")),
      ["SEC-DLP-001", "SEC-COMPLIANCE-001", "SEC-REDTEAM-001", "SEC-ESCALATION-001", "SEC-HONEYPOT-001"]
    ).issues).toContain("EMPLOYEE_COUNT_BELOW_BASELINE");
    const healthy = checkRegistryIntegrity(
      Array.from({ length: 23 }, (_, index) => "EMP-" + String(index + 1).padStart(3, "0")),
      ["SEC-DLP-001", "SEC-COMPLIANCE-001", "SEC-REDTEAM-001", "SEC-ESCALATION-001", "SEC-HONEYPOT-001"]
    );
    expect(healthy.state).toBe("healthy");
    const expanded = checkRegistryIntegrity(
      [...Array.from({ length: 23 }, (_, index) => "EMP-" + String(index + 1).padStart(3, "0")), "EMP-024"],
      ["SEC-DLP-001", "SEC-COMPLIANCE-001", "SEC-REDTEAM-001", "SEC-ESCALATION-001", "SEC-HONEYPOT-001", "SEC-NEW-001"]
    );
    expect(expanded.state).toBe("healthy");
    const collision = checkRegistryIntegrity(["EMP-001", "EMP-023"], ["EMP-023", "SEC-2", "SEC-3", "SEC-4", "SEC-5"]);
    expect(collision.issues).toContain("EMPLOYEE_PROTECTION_ID_COLLISION");
  });

  it("maps only fully scoped assignments into the workspace stage", () => {
    const assignment = toSafeWorkspaceAssignment({
      id: "assignment-1", employee_agent_id: "EMP-023", project_id: "project-1",
      employee_name: "EMP-023", project_name: "Security review", status: "queued", scope_verified: true,
      updated_at: "2026-12-27T10:00:00.000Z", instructions: "private instructions", raw_payload: "hidden"
    } as never);
    expect(assignment?.scopeVerified).toBe(true);
    expect(assignment?.status).toBe("queued");
    expect(JSON.stringify(assignment)).not.toContain("private instructions");
    expect(toSafeWorkspaceAssignment({ id: "assignment-2", project_id: "p1", employee_agent_id: null })).toBeNull();
  });

  it("requires all three execution scope identifiers before showing a run", () => {
    expect(toSafeWorkspaceRun({ id: "r1", employee_agent_id: "e1", project_id: null })).toBeNull();
    const run = toSafeWorkspaceRun({
      id: "r2", employee_agent_id: "e1", project_id: "p1", employee_name: "EMP-023",
      project_name: "Project", status: "running", started_at: "2026-12-27T10:00:00.000Z", scope_verified: true,
      output_json: '{"secret":"hidden"}', stack_trace: "hidden"
    } as never);
    expect(toSafeWorkspaceRun({ id: "r3", employee_agent_id: "e1", project_id: "p1", employee_name: "EMP-023", project_name: "Project", status: "running", scope_verified: false })).toBeNull();
    expect(run?.scopeVerified).toBe(true);
    expect(run?.status).toBe("running");
    expect(JSON.stringify(run)).not.toContain("secret");
    expect(JSON.stringify(run)).not.toContain("stack_trace");
  });
});
