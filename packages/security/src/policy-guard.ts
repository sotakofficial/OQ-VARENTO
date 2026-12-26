/**
 * OQ VARENTO — Phase 4 security policy guards.
 *
 * These guards are deliberately fail-closed. They are reusable policy
 * primitives, not a substitute for verifying a session at the trusted API
 * boundary or for keeping signing keys in a secret manager.
 */

export const OWNER_AUTH_ISSUER = "oq-owner-auth" as const;
export const OWNER_AUTH_AUDIENCE = "oq-owner-admin" as const;
export const EMPLOYEE_23_ID = "EMP-023-SEC-PATCHER" as const;

export class PolicyGuardError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "PolicyGuardError";
    this.code = code;
  }
}

function deny(code: string, message: string): never {
  throw new PolicyGuardError(code, message);
}

/**
 * The caller must pass claims extracted from a cryptographically verified
 * owner session. Do not pass client-supplied request-body values here.
 */
export function assertOwnerSession(
  issuer: string,
  audience: string,
  mfaVerified: boolean,
): asserts issuer is typeof OWNER_AUTH_ISSUER {
  if (issuer !== OWNER_AUTH_ISSUER) {
    deny("owner_issuer_mismatch", "Owner session issuer must be oq-owner-auth.");
  }
  if (audience !== OWNER_AUTH_AUDIENCE) {
    deny("owner_audience_mismatch", "Owner session audience is not the owner control panel.");
  }
  if (mfaVerified !== true) {
    deny("owner_mfa_required", "A verified second factor is required for owner access.");
  }
}

/**
 * The financial control is intentionally strict: the lock must remain on
 * and paid fallback must remain disabled. A caller cannot opt out by passing
 * a truthy string or a missing value.
 */
export function assertBillingLocked(
  lockEnabled: boolean,
  paidFallbackAllowed: boolean,
): asserts lockEnabled is true {
  if (lockEnabled !== true) {
    deny("billing_kill_lock_required", "Billing Kill-Lock must remain TRUE.");
  }
  if (paidFallbackAllowed !== false) {
    deny("paid_fallback_forbidden", "Silent paid-provider fallback is forbidden.");
  }
}

export interface SignedApprovalInput {
  projectId: string;
  repoUrl: string;
  branch: string;
  commitSha: string;
  expiresAt: string | number;
  signature: string;
  nowMs: number;
}

export interface SignedApprovalPayload {
  projectId: string;
  repoUrl: string;
  branch: string;
  commitSha: string;
  expiresAt: string;
}

export type SignedApprovalVerifier = (
  canonicalPayload: string,
  signatureBase64: string,
) => boolean | Promise<boolean>;

const BASE64_SIGNATURE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
let trustedSignatureVerifier: SignedApprovalVerifier | null = null;

/** Configure once at trusted server startup with a verifier backed by secret storage. */
export function configureSignedApprovalVerifier(verifier: SignedApprovalVerifier): void {
  if (typeof verifier !== "function") {
    deny("approval_verifier_required", "A trusted server-side signature verifier is required.");
  }
  if (trustedSignatureVerifier !== null && trustedSignatureVerifier !== verifier) {
    deny("approval_verifier_already_configured", "The trusted approval verifier cannot be replaced at runtime.");
  }
  trustedSignatureVerifier = verifier;
}

const SHA_PATTERN = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;
const BRANCH_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,254}$/;

function parseExpiry(value: string | number): number {
  if (typeof value === "number") return value;
  const parsed = Date.parse(value);
  return parsed;
}

function canonicalApprovalPayload(
  approval: SignedApprovalInput,
  expiresAtMs: number,
): string {
  const payload: SignedApprovalPayload = {
    projectId: approval.projectId.trim(),
    repoUrl: approval.repoUrl,
    branch: approval.branch,
    commitSha: approval.commitSha.toLowerCase(),
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
  // Fixed property order; the signer and verifier must use this exact form.
  return JSON.stringify(payload);
}

/**
 * Verify an approval bound to the exact project, repository, branch, commit
 * and expiry. A verifier backed by a trusted key in the server secret store
 * is mandatory. The UI/client must never be treated as the trust boundary.
 */
export async function assertSignedApproval(
  approval: SignedApprovalInput,
  verifierOverride?: SignedApprovalVerifier,
): Promise<void> {
  if (!approval || typeof approval !== "object") {
    deny("approval_invalid", "A signed approval object is required.");
  }
  if (typeof approval.projectId !== "string" ||
      approval.projectId.trim().length < 1 ||
      approval.projectId.trim().length > 128) {
    deny("approval_project_invalid", "Approval project ID is invalid.");
  }

  let repo: URL;
  try {
    repo = new URL(approval.repoUrl);
  } catch {
    deny("approval_repository_invalid", "Approval repository URL is invalid.");
  }
  if (repo.protocol !== "https:" || repo.hostname.toLowerCase() !== "github.com" ||
      repo.username !== "" || repo.password !== "" || repo.search !== "" || repo.hash !== "") {
    deny("approval_repository_invalid", "Only a canonical HTTPS GitHub repository URL is accepted.");
  }
  const repoParts = repo.pathname.split("/").filter(Boolean);
  if (repoParts.length !== 2 ||
      !/^[A-Za-z0-9_.-]{1,100}$/.test(repoParts[0] ?? "") ||
      !/^[A-Za-z0-9_.-]{1,100}$/.test((repoParts[1] ?? "").replace(/\.git$/i, ""))) {
    deny("approval_repository_invalid", "Approval must identify exactly one GitHub owner and repository.");
  }

  if (typeof approval.branch !== "string" || !BRANCH_PATTERN.test(approval.branch) ||
      approval.branch.includes("..") || approval.branch.includes("//") ||
      approval.branch.includes("@{") || approval.branch.endsWith("/") ||
      approval.branch.endsWith(".") || approval.branch.endsWith(".lock")) {
    deny("approval_branch_invalid", "Approval branch name is invalid.");
  }
  if (typeof approval.commitSha !== "string" || !SHA_PATTERN.test(approval.commitSha)) {
    deny("approval_commit_invalid", "Approval must be bound to a full commit SHA.");
  }

  const expiresAtMs = parseExpiry(approval.expiresAt);
  if (!Number.isFinite(expiresAtMs) || !Number.isFinite(approval.nowMs)) {
    deny("approval_time_invalid", "Approval expiry and current time must be valid timestamps.");
  }
  if (expiresAtMs <= approval.nowMs) {
    deny("approval_expired", "This approval has expired.");
  }
  if (expiresAtMs - approval.nowMs > 24 * 60 * 60 * 1000) {
    deny("approval_expiry_too_long", "Approval lifetime cannot exceed 24 hours.");
  }

  if (typeof approval.signature !== "string" ||
      approval.signature.length < 40 ||
      approval.signature.length > 1024 ||
      !BASE64_SIGNATURE.test(approval.signature)) {
    deny("approval_signature_invalid", "Approval signature is missing or malformed.");
  }
  const verifySignature = verifierOverride ?? trustedSignatureVerifier;
  if (typeof verifySignature !== "function") {
    deny("approval_verifier_required", "A trusted server-side signature verifier is required.");
  }

  const canonicalPayload = canonicalApprovalPayload(approval, expiresAtMs);
  let verified = false;
  try {
    verified = await verifySignature(canonicalPayload, approval.signature);
  } catch {
    deny("approval_signature_verification_failed", "Approval signature verification failed.");
  }
  if (verified !== true) {
    deny("approval_signature_verification_failed", "Approval signature is not valid for this exact change.");
  }
}

/**
 * EMP-023 is a security patching specialist, not an approver or platform
 * administrator. Unknown actions are denied rather than implicitly allowed.
 */
export type Employee23Action =
  | "read_security_evidence"
  | "run_security_scan"
  | "run_sandbox_tests"
  | "prepare_isolated_patch_branch"
  | "submit_patch_for_owner_review"
  | "recommend_emergency_stop"
  | "approve"
  | "reject_owner_approval"
  | "merge"
  | "deploy"
  | "production_write"
  | "change_auth_policy"
  | "unlock_billing"
  | "allow_paid_fallback"
  | "read_secret_value"
  | "grant_credentials"
  | "disable_audit_log"
  | "override_owner";

const EMPLOYEE_23_ALLOWED_ACTIONS = new Set<Employee23Action>([
  "read_security_evidence",
  "run_security_scan",
  "run_sandbox_tests",
  "prepare_isolated_patch_branch",
  "submit_patch_for_owner_review",
  "recommend_emergency_stop",
]);

export function assertEmployee23Boundary(action: string): void {
  if (!EMPLOYEE_23_ALLOWED_ACTIONS.has(action as Employee23Action)) {
    deny("employee_23_action_forbidden", "EMP-023 cannot approve, merge, deploy, change billing/auth policy, access secrets, or bypass the owner.");
  }
}
