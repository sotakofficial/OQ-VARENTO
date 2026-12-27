import { describe, expect, it } from "vitest";
import { createCapabilityProposal, decidePlatformCapability, evaluateCapabilityDefinition, PLATFORM_CAPABILITY_REGISTRY } from "../../packages/agents/src/platform-capability-registry";
import { EMPLOYEE_REGISTRY } from "../../packages/agents/src/registry-23";
import { PROTECTION_TEAM_MATRIX } from "../../packages/security/src/protection-teams";

describe("extensible platform capability registry", () => {
  it("keeps high-impact and financial capabilities locked", () => {
    for (const id of ["browser.write", "content.publish", "commerce.purchase", "finance.payout"]) {
      expect(decidePlatformCapability(id, { adapterConnected: true, ownerApproved: true, independentApprovalCount: 2 })).toEqual({ allowed: false, code: "CAPABILITY_LOCKED" });
    }
  });

  it("requires an adapter, owner approval and independent approvals", () => {
    expect(decidePlatformCapability("code.develop", { adapterConnected: false, ownerApproved: true, independentApprovalCount: 2 })).toEqual({ allowed: false, code: "CAPABILITY_NOT_CONNECTED" });
    expect(decidePlatformCapability("code.develop", { adapterConnected: true, ownerApproved: false, independentApprovalCount: 2 })).toEqual({ allowed: false, code: "OWNER_APPROVAL_REQUIRED" });
    expect(decidePlatformCapability("campaigns.manage", { adapterConnected: true, ownerApproved: true, independentApprovalCount: 1 })).toEqual({ allowed: false, code: "FOUR_EYES_REQUIRED" });
  });

  it("keeps the 23 employees and five protection teams as separate registries", () => {
    expect(EMPLOYEE_REGISTRY).toHaveLength(23);
    expect(EMPLOYEE_REGISTRY.filter((employee) => employee.code === "EMP-023")).toHaveLength(1);
    expect(PROTECTION_TEAM_MATRIX).toHaveLength(5);
    expect(PROTECTION_TEAM_MATRIX.some((team) => team.actorId === "SEC-ESCALATION-001")).toBe(true);
    expect(EMPLOYEE_REGISTRY.some((employee) => employee.code === "EMP-023" && employee.allowedTools.includes("security:kill-switch:recommend"))).toBe(true);
  });

  it("never treats an absent adapter as connected", () => {
    expect(decidePlatformCapability("code.develop", { adapterConnected: true, ownerApproved: true, independentApprovalCount: 2 }))
      .toEqual({ allowed: false, code: "CAPABILITY_NOT_CONNECTED" });
  });

  it("supports a future connected adapter only after every gate passes", () => {
    const base = PLATFORM_CAPABILITY_REGISTRY.find((item) => item.id === "code.develop")!;
    const connected = { ...base, state: "connected" as const, adapter: "test-adapter" };
    expect(evaluateCapabilityDefinition(connected, { adapterConnected: false, ownerApproved: true, independentApprovalCount: 2 }))
      .toEqual({ allowed: false, code: "ADAPTER_NOT_CONNECTED" });
    expect(evaluateCapabilityDefinition(connected, { adapterConnected: true, ownerApproved: false, independentApprovalCount: 2 }))
      .toEqual({ allowed: false, code: "OWNER_APPROVAL_REQUIRED" });
    expect(evaluateCapabilityDefinition(connected, { adapterConnected: true, ownerApproved: true, independentApprovalCount: 1 }))
      .toEqual({ allowed: false, code: "FOUR_EYES_REQUIRED" });
    expect(evaluateCapabilityDefinition(connected, { adapterConnected: true, ownerApproved: true, independentApprovalCount: 2 }))
      .toEqual({ allowed: true, mode: "connected" });
    expect(evaluateCapabilityDefinition({ ...connected, adapter: null }, { adapterConnected: true, ownerApproved: true, independentApprovalCount: 2 }))
      .toEqual({ allowed: false, code: "ADAPTER_NOT_CONNECTED" });
  });

  it("creates proposals without granting tools or starting execution", () => {
    expect(createCapabilityProposal("browser.read")).toEqual({
      capabilityId: "browser.read", status: "proposal_only", grantsChanged: false, executionStarted: false
    });
    expect(() => createCapabilityProposal("unknown.tool")).toThrow("CAPABILITY_UNKNOWN");
    expect(PLATFORM_CAPABILITY_REGISTRY).toHaveLength(13);
  });
});
