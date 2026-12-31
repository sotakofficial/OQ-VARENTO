export type HoldStatus = "PASS" | "FAIL" | "HOLD" | "UNAVAILABLE";
export type ExecutionMode = "sandbox" | "live";
export interface CheckRule { id: string; description: string; required: boolean; }
export interface PlaybookPack {
  id: string;
  version: "1.0.0";
  title: string;
  purpose: string;
  ownerRoles: readonly string[];
  learningObjectives: readonly string[];
  workflow: readonly string[];
  checks: readonly CheckRule[];
  defaultMode: "sandbox";
  externalExecution: false;
  status: "READY_FOR_REVIEW" | "HOLD";
}
export interface QualityChecklistItem { id: string; check: string; required: boolean; }
export interface HoldDependency { key: string; state: "HOLD" | "UNAVAILABLE"; reason: string; }
export interface AgentBlueprint {
  id: string; codeName: string; department: string;
  tenantIsolation: { required: true; tenantScope: "strict_match"; crossTenantAccess: "deny_403_hold" };
  personaAndMode: { defaultTone: string; securityOverride: "strict_mode_zero_emoji_zero_humor"; consumesSharedPersonaPolicy: true; quranAndAuthenticHadithOnly: true; ttsPreflightRequired: true };
  capabilities: { allowedDrafting: readonly string[]; forbiddenActions: readonly string[]; autoExecute: false };
  executionLifecycle: { defaultMode: "sandbox"; promotionRequirements: readonly string[] };
  holdState: { status: "HOLD" | "UNAVAILABLE"; defaultReasonCode: string; blockingDependencies: readonly HoldDependency[]; auditOnBlock: "append_only_audit_log" };
  qualityStandards: { minScoreToPromote: number; checklist: readonly QualityChecklistItem[] };
  verification: { unitTestTarget: string; requiresRealCiPass: true; allowSyntheticPass: false };
}
export interface BlueprintValidationResult { valid: boolean; canPromoteToLive: boolean; errors: string[]; }
export interface PromotionEvidence {
  tenantId: string; draftTenantId: string; explicitApproval: boolean;
  gateA: HoldStatus; gateB: HoldStatus; ownerRouteTouched: boolean; stepUpVerified: boolean;
  qualityScore: number; requiredChecksPassed: boolean; sandboxVariantsCompared: number;
  metricsVerified: boolean; externalDependencies: readonly HoldDependency[];
}
export interface PromotionDecision { status: HoldStatus; canPromote: boolean; reasons: readonly string[]; }
