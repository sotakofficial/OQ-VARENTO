export const MARKETPLACE_CONFIG = Object.freeze({
  billingKillLockEnabled: true,
  paidPurchasesEnabled: false,
  subscriptionsEnabled: false,
  rentalsEnabled: false,
  commissionsEnabled: false,
  creatorPayoutsEnabled: false,
  withdrawalsEnabled: false,
  freeSandboxTrialsEnabled: true,
  defaultListingStatus: "SANDBOX_MOCK" as const
});

export type MarketplaceAction =
  | "BROWSE"
  | "PREVIEW"
  | "SANDBOX_TRIAL"
  | "INSTALL_PROJECT"
  | "PURCHASE"
  | "SUBSCRIBE"
  | "RENT"
  | "COMMISSION"
  | "CREATOR_PAYOUT"
  | "WITHDRAW";

export interface MarketplacePrincipal {
  tenantId: string;
  projectId: string;
  userId: string;
  surface: "personal" | "owner";
}

export interface OwnerAuthorization {
  issuer: "oq-owner-auth";
  audience: "oq-owner-admin";
  subject: string;
  mfaVerified: boolean;
  reauthenticatedAt: number;
  signedApproval: string;
  approvalExpiresAt: number;
  signatureVerified: boolean;
  scope: string;
}

export interface MarketplaceListing {
  id: string;
  name: string;
  description: string;
  employeeCode: string;
  status: "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
  priceMinor: number;
  currency: string;
  capabilities: readonly string[];
}

export type MarketplaceDecision =
  | { allowed: true; mode: "READ_ONLY" | "SANDBOX_MOCK" | "PROJECT_SCOPED_INSTALL" }
  | { allowed: false; code: "LOCKED_BY_BILLING_KILL_LOCK" | "OWNER_AUTH_REQUIRED" | "PROJECT_SCOPE_REQUIRED" | "LISTING_LOCKED"; reason: string };

const FINANCIAL_ACTIONS = new Set<MarketplaceAction>([
  "PURCHASE", "SUBSCRIBE", "RENT", "COMMISSION", "CREATOR_PAYOUT", "WITHDRAW"
]);

function validOwnerAuthorization(auth: OwnerAuthorization | undefined, now = Date.now()): boolean {
  return !!auth &&
    auth.issuer === "oq-owner-auth" &&
    auth.audience === "oq-owner-admin" &&
    auth.mfaVerified === true &&
    auth.signatureVerified === true &&
    auth.subject.length > 0 &&
    auth.signedApproval.length >= 32 &&
    auth.reauthenticatedAt <= now &&
    now - auth.reauthenticatedAt <= 5 * 60 * 1000 &&
    auth.approvalExpiresAt > now &&
    auth.scope === "marketplace:financial-control";
}

export function assertMarketplaceConfiguration(config = MARKETPLACE_CONFIG): void {
  if (
    config.billingKillLockEnabled !== true ||
    config.paidPurchasesEnabled !== false ||
    config.subscriptionsEnabled !== false ||
    config.rentalsEnabled !== false ||
    config.commissionsEnabled !== false ||
    config.creatorPayoutsEnabled !== false ||
    config.withdrawalsEnabled !== false
  ) {
    throw new Error("MARKETPLACE_FINANCIAL_CONTROLS_MUST_FAIL_CLOSED");
  }
}

export function decideMarketplaceAction(
  action: MarketplaceAction,
  principal: MarketplacePrincipal,
  listing?: MarketplaceListing
): MarketplaceDecision {
  assertMarketplaceConfiguration();
  if (FINANCIAL_ACTIONS.has(action)) {
    return {
      allowed: false,
      code: "LOCKED_BY_BILLING_KILL_LOCK",
      reason: "Billing Kill-Lock is enabled. Purchases, subscriptions, rentals, commissions, creator payouts and withdrawals are disabled."
    };
  }
  if (!principal.tenantId || !principal.projectId || !principal.userId || principal.surface !== "personal") {
    return { allowed: false, code: "PROJECT_SCOPE_REQUIRED", reason: "A personal user session and explicit project scope are required." };
  }
  if (action === "BROWSE") return { allowed: true, mode: "READ_ONLY" };
  if (!listing || listing.status === "LOCKED") {
    return { allowed: false, code: "LISTING_LOCKED", reason: "This listing is not available for user preview or installation." };
  }
  if (action === "PREVIEW" || action === "SANDBOX_TRIAL") {
    return listing.status === "SANDBOX_MOCK"
      ? { allowed: true, mode: "SANDBOX_MOCK" }
      : { allowed: false, code: "LISTING_LOCKED", reason: "Only SANDBOX_MOCK listings can be tried without activation." };
  }
  if (action === "INSTALL_PROJECT") {
    return listing.status === "SANDBOX_MOCK"
      ? { allowed: true, mode: "PROJECT_SCOPED_INSTALL" }
      : { allowed: false, code: "LISTING_LOCKED", reason: "Only mock employees can be installed into a project without owner activation." };
  }
  return { allowed: false, code: "LOCKED_BY_BILLING_KILL_LOCK", reason: "Action is not enabled by the current marketplace policy." };
}

export function assertOwnerFinancialChange(
  auth: OwnerAuthorization | undefined,
  requestedConfig: Partial<typeof MARKETPLACE_CONFIG>
): never {
  if (!validOwnerAuthorization(auth)) throw new Error("OWNER_AUTH_REQUIRED");
  if (requestedConfig.billingKillLockEnabled !== true) {
    throw new Error("BILLING_KILL_LOCK_CANNOT_BE_DISABLED_BY_MARKETPLACE_CONFIG");
  }
  throw new Error("FINANCIAL_FEATURES_REMAIN_LOCKED_PENDING_SEPARATE_OWNER_APPROVED_RELEASE");
}

export function marketplacePublicConfig(): typeof MARKETPLACE_CONFIG & { financialState: "LOCKED" } {
  assertMarketplaceConfiguration();
  return { ...MARKETPLACE_CONFIG, financialState: "LOCKED" };
}
