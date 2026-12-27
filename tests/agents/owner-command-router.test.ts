import { describe, expect, it } from "vitest";
import { createEmployeeExpansionProposal, routeOwnerCommand } from "../../packages/agents/src/owner-command-router";

describe("owner command proposal router", () => {
  it("routes security work to EMP-023 separately from five protection identities", () => {
    const proposal = routeOwnerCommand("راجع محاولة تجاوز صلاحيات وأعد تقريرًا أمنيًا");
    expect(proposal.intent).toBe("security");
    expect(proposal.employeeAssignments.some((item) => item.employeeAgentId === "EMP-023")).toBe(true);
    expect(proposal.independentProtectionActors).toHaveLength(5);
    expect(proposal.independentProtectionActors).not.toContain("EMP-023");
    expect(proposal.requiresFourEyes).toBe(true);
  });

  it("routes video and growth work to relevant employees without claiming execution", () => {
    const video = routeOwnerCommand("جهّز Hook وسيناريو فيديو وتعليق صوتي عربي");
    expect(video.intent).toBe("video_content");
    expect(video.employeeAssignments.map((item) => item.employeeAgentId)).toContain("EMP-004");
    const growth = routeOwnerCommand("حلل حملة وشراكة مع عميل");
    expect(growth.intent).toBe("growth_partnerships");
    expect(growth.requiresFourEyes).toBe(true);
    for (const proposal of [video, growth]) {
      expect(proposal.mode).toBe("proposal_only");
      expect(proposal.executionStarted).toBe(false);
      expect(proposal.toolGrantsChanged).toBe(false);
      expect(proposal.scopeBindingRequired).toBe(true);
      expect(proposal.employeeAssignments.every((item) => item.scopeBinding === "requires_server_tenant_project_employee_validation")).toBe(true);
    }
  });

  it("prepares employee expansion only as a server-bound triple-scope proposal", () => {
    const proposal = createEmployeeExpansionProposal({
      projectId: "project-7", specialty: "Video localization", objective: "Build an Arabic localization specialist."
    });
    expect(proposal.status).toBe("proposal_only");
    expect(proposal.tenantBinding).toBe("server_authenticated_session");
    expect(proposal.employeeAgentId).toBe("server_generated_after_approval");
    expect(proposal.requiredScope).toEqual(["tenant_id", "project_id", "employee_agent_id"]);
    expect(proposal.requiresOwnerApproval).toBe(true);
    expect(proposal.requiresFourEyes).toBe(true);
    expect(proposal.registryMutation).toBe(false);
    expect(proposal.executionStarted).toBe(false);
    expect(() => createEmployeeExpansionProposal({ projectId: "", specialty: "x", objective: "y" })).toThrow("EMPLOYEE_EXPANSION_REQUEST_INVALID");
  });

  it("rejects empty or oversized commands", () => {
    expect(() => routeOwnerCommand("  ")).toThrow("OWNER_COMMAND_INVALID");
    expect(() => routeOwnerCommand("x".repeat(8001))).toThrow("OWNER_COMMAND_INVALID");
  });
});
