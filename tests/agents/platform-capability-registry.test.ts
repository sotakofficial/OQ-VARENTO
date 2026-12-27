import { describe, expect, it } from "vitest";
import { createCapabilityProposal, decidePlatformCapability, PLATFORM_CAPABILITY_REGISTRY } from "../../packages/agents/src/platform-capability-registry";

describe("extensible platform capability registry", () => {
  it("keeps high-impact and financial capabilities locked", () => {
    for (const id of ["browser.write", "content.publish", "commerce.purchase", "finance.payout"]) {
      expect(decidePlatformCapability(id, { adapterConnected: true, ownerApproved: true, independentApprovalCount: 2 })).toEqual({ allowed: false, code: "CAPABILITY_LOCKED" });
    }
  });

  it("requires an adapter, owner approval and independent approvals", () => {
    expect(decidePlatformCapability("code.develop", { adapterConnected: false, ownerApproved: true, independentApprovalCount: 2 })).toEqual({ allowed: false, code: "ADAPTER_NOT_CONNECTED" });
    expect(decidePlatformCapability("code.develop", { adapterConnected: true, ownerApproved: false, independentApprovalCount: 2 })).toEqual({ allowed: false, code: "OWNER_APPROVAL_REQUIRED" });
    expect(decidePlatformCapability("campaigns.manage", { adapterConnected: true, ownerApproved: true, independentApprovalCount: 1 })).toEqual({ allowed: false, code: "FOUR_EYES_REQUIRED" });
  });

  it("creates proposals without granting tools or starting execution", () => {
    expect(createCapabilityProposal("browser.read")).toEqual({
      capabilityId: "browser.read", status: "proposal_only", grantsChanged: false, executionStarted: false
    });
    expect(() => createCapabilityProposal("unknown.tool")).toThrow("CAPABILITY_UNKNOWN");
    expect(PLATFORM_CAPABILITY_REGISTRY).toHaveLength(13);
  });
});
