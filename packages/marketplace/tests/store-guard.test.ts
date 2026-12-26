import { describe, expect, it } from "vitest";
import { decideMarketplaceAction, MARKETPLACE_CONFIG, marketplacePublicConfig } from "../src/store-guard";

const principal = { tenantId: "tenant-a", projectId: "project-a", userId: "user-a", surface: "personal" as const };
const listing = { id: "listing-a", name: "Mock employee", description: "Test", employeeCode: "EMP-001", status: "SANDBOX_MOCK" as const, priceMinor: 0, currency: "USD", capabilities: [] };

describe("marketplace financial lock", () => {
  it("locks all financial features by default", () => {
    expect(MARKETPLACE_CONFIG.billingKillLockEnabled).toBe(true);
    expect(MARKETPLACE_CONFIG.paidPurchasesEnabled).toBe(false);
    expect(MARKETPLACE_CONFIG.subscriptionsEnabled).toBe(false);
    expect(MARKETPLACE_CONFIG.rentalsEnabled).toBe(false);
    expect(MARKETPLACE_CONFIG.commissionsEnabled).toBe(false);
    expect(MARKETPLACE_CONFIG.creatorPayoutsEnabled).toBe(false);
    expect(MARKETPLACE_CONFIG.withdrawalsEnabled).toBe(false);
  });

  it("returns an explicit lock reason for financial actions", () => {
    const result = decideMarketplaceAction("PURCHASE", principal, listing);
    expect(result).toMatchObject({ allowed: false, code: "LOCKED_BY_BILLING_KILL_LOCK" });
  });

  it("allows only free mock trials", () => {
    expect(decideMarketplaceAction("SANDBOX_TRIAL", principal, listing)).toMatchObject({ allowed: true, mode: "SANDBOX_MOCK" });
    expect(marketplacePublicConfig().financialState).toBe("LOCKED");
  });
});
