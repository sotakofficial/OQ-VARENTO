import { describe, expect, it } from "vitest";
import {
  assertBillingLocked,
  assertEmployee23Boundary,
  assertOwnerSession,
  assertSignedApproval,
  PolicyGuardError,
} from "../src/policy-guard";

function expectPolicyError(run: () => unknown, code: string) {
  try {
    run();
    throw new Error("Expected policy guard to reject the input.");
  } catch (error) {
    expect(error).toBeInstanceOf(PolicyGuardError);
    expect((error as PolicyGuardError).code).toBe(code);
  }
}

describe("OQ VARENTO Phase 4 policy guards", () => {
  it("accepts only the dedicated owner issuer, audience and verified MFA", () => {
    expect(() => assertOwnerSession("oq-owner-auth", "oq-owner-admin", true)).not.toThrow();
    expectPolicyError(() => assertOwnerSession("oq-user-auth", "oq-owner-admin", true), "owner_issuer_mismatch");
    expectPolicyError(() => assertOwnerSession("oq-owner-auth", "oq-user-app", true), "owner_audience_mismatch");
    expectPolicyError(() => assertOwnerSession("oq-owner-auth", "oq-owner-admin", false), "owner_mfa_required");
  });

  it("keeps billing locked and forbids paid fallback", () => {
    expect(() => assertBillingLocked(true, false)).not.toThrow();
    expectPolicyError(() => assertBillingLocked(false, false), "billing_kill_lock_required");
    expectPolicyError(() => assertBillingLocked(true, true), "paid_fallback_forbidden");
  });

  it("allows only explicitly safe EMP-023 actions", () => {
    expect(() => assertEmployee23Boundary("run_security_scan")).not.toThrow();
    expect(() => assertEmployee23Boundary("prepare_isolated_patch_branch")).not.toThrow();
    expectPolicyError(() => assertEmployee23Boundary("approve"), "employee_23_action_forbidden");
    expectPolicyError(() => assertEmployee23Boundary("deploy"), "employee_23_action_forbidden");
    expectPolicyError(() => assertEmployee23Boundary("read_secret_value"), "employee_23_action_forbidden");
    expectPolicyError(() => assertEmployee23Boundary("unknown_action"), "employee_23_action_forbidden");
  });

  it("requires a trusted signature verifier and rejects expired approval", async () => {
    const approval = {
      projectId: "oq-varento",
      repoUrl: "https://github.com/sotakofficial/OQ-VARENTO",
      branch: "feat/phase-4-owner-admin-security-console",
      commitSha: "0123456789abcdef0123456789abcdef01234567",
      expiresAt: "2026-12-26T12:00:00.000Z",
      signature: "c2lnbmVkLWFwcHJvdmFsLWRlbW8tY29udGVudC1ub3QtYS1yZWFsLXNpZw==",
      nowMs: Date.parse("2026-12-26T00:00:00.000Z"),
    };
    await expect(assertSignedApproval(approval)).rejects.toMatchObject({ code: "approval_verifier_required" });
    await expect(assertSignedApproval(approval, async () => true)).resolves.toBeUndefined();
    await expect(assertSignedApproval(approval, async () => false)).rejects.toMatchObject({ code: "approval_signature_verification_failed" });
    await expect(assertSignedApproval({ ...approval, expiresAt: "2020-01-01T00:00:00.000Z" }, async () => true))
      .rejects.toMatchObject({ code: "approval_expired" });
  });
});
