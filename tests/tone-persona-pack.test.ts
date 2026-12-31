import { describe, expect, it } from "vitest";
import { EMPLOYEE_REGISTRY } from "../packages/agents/src/registry-23";
import { EMPLOYEE_DISPLAY_NAMES, getEmployeeDisplayNameRecord, getPendingEmployeeDisplayNameQuestions } from "../packages/agents/src/employee-display-names";
import { buildReferenceAwareness } from "../packages/agents/src/reference-awareness";
import { OQ_VARENTO_VOICE_POLICY, resolveZeroCostVoiceFallback, getVoiceProductionInstruction } from "../packages/agents/src/voice-fallback-policy";
import { getEmployeePersonaInstruction } from "../packages/agents/src/persona-policy";
import {
  OQ_VARENTO_TONE_PERSONA_PACK,
  buildOwnerReturnReport,
  getEmployeeToneInstruction,
  getExecutiveToneInstruction,
  getTimeAwareGreeting,
} from "../packages/agents/src/tone-persona-pack";

describe("OQ VARENTO shared tone and persona pack", () => {
  it("covers the executive CEO and all 23 employees without granting tools", () => {
    expect(OQ_VARENTO_TONE_PERSONA_PACK.appliesTo).toHaveLength(24);
    expect(EMPLOYEE_REGISTRY).toHaveLength(23);
    expect(EMPLOYEE_REGISTRY.every((employee) => employee.allowedTools.length === 0 && employee.executionAuthority === "CEO_MEDIATED")).toBe(true);
    expect(getExecutiveToneInstruction()).toContain("only internal operational executor");
    expect(getEmployeePersonaInstruction("EMP-001")).toContain("CEO-mediated workflow");
    for (const employee of EMPLOYEE_REGISTRY) {
      expect(getEmployeeToneInstruction(employee.code)).toContain(employee.code);
      expect(getEmployeeToneInstruction(employee.code)).toContain("Never disclose");
    }
    expect(() => getEmployeeToneInstruction("EMP-999")).toThrow("UNKNOWN_EMPLOYEE_TONE_PROFILE");
  });

  it("keeps the 23 employee display names separate from the approved CEO display identity", () => {
    const employeeDisplayNames = EMPLOYEE_DISPLAY_NAMES.filter((record) => record.employeeCode !== "ceo");
    const ceoDisplayName = getEmployeeDisplayNameRecord("ceo");

    expect(EMPLOYEE_DISPLAY_NAMES).toHaveLength(24);
    expect(employeeDisplayNames).toHaveLength(23);
    expect(employeeDisplayNames.map((record) => record.employeeCode)).toEqual(EMPLOYEE_REGISTRY.map((employee) => employee.code));
    expect(employeeDisplayNames.every((record) => record.approvalStatus === "APPROVED" && record.displayOnly)).toBe(true);
    expect(getEmployeeDisplayNameRecord("EMP-009")).toMatchObject({
      employeeCode: "EMP-009",
      display_name: "طارق",
      approvalStatus: "APPROVED",
      displayOnly: true,
    });
    expect(ceoDisplayName).toMatchObject({
      employeeCode: "ceo",
      display_name: "سراج",
      approvalStatus: "APPROVED",
      displayOnly: true,
    });
    expect(getPendingEmployeeDisplayNameQuestions()).toHaveLength(0);
  });
  it("separates runtime time, trusted reference time and JWT identity", () => {
    const value=buildReferenceAwareness({runtimeTime:"2026-12-30T00:00:00.000Z",verifiedJwt:{tenantId:"tenant-a",userId:"owner-a"}});
    expect(value.runtimeTime.status).toBe("RUNTIME_TIME");
    expect(value.trustedReferenceTime.status).toBe("UNVERIFIED");
    expect(value.legalReference.status).toBe("UNVERIFIED");
    expect(value.accountIdentity).toMatchObject({status:"VERIFIED_JWT",tenantId:"tenant-a",userId:"owner-a"});
    expect(()=>buildReferenceAwareness({runtimeTime:"now",verifiedJwt:null})).toThrow("VERIFIED_JWT_IDENTITY_REQUIRED");
  });
  it("defines Egyptian voice and safe free fallback exhaustion", () => {
    expect(OQ_VARENTO_VOICE_POLICY.defaultLocale).toBe("ar-EG");
    expect(OQ_VARENTO_VOICE_POLICY.durationPolicy).toBe("NO_FIXED_DURATION_LIMIT");
    expect(OQ_VARENTO_VOICE_POLICY.externalVoiceProviders).toBe("HOLD_UNAVAILABLE");
    expect(resolveZeroCostVoiceFallback(["BROWSER_NATIVE_SPEECH","TEXT_AND_CAPTIONS"])).toBe("BROWSER_NATIVE_SPEECH");
    expect(resolveZeroCostVoiceFallback([])).toBe("HOLD_EXPORT");
    expect(getVoiceProductionInstruction({length:"LONG",orientation:"LANDSCAPE"})).toContain("لا توجد مدة ثابتة مفروضة");
  });
  it("uses a time-aware greeting only for a valid supplied local hour", () => {
    expect(getTimeAwareGreeting(8)).toBe("صباح الخير");
    expect(getTimeAwareGreeting(15)).toBe("مساء الخير");
    expect(getTimeAwareGreeting(20, "en")).toBe("Good evening");
    expect(getTimeAwareGreeting(23)).toBe("أهلًا بيك");
    expect(getTimeAwareGreeting(24)).toBe("أهلًا بيك");
    expect(getTimeAwareGreeting(-1, "en")).toBe("Hello");
  });

  it("keeps security boundaries explicit and immutable in the shared pack", () => {
    expect(OQ_VARENTO_TONE_PERSONA_PACK.security.secretDisclosure).toBe("ABSOLUTELY_FORBIDDEN");
    expect(OQ_VARENTO_TONE_PERSONA_PACK.security.employeeDirectInternalTools).toBe(false);
    expect(OQ_VARENTO_TONE_PERSONA_PACK.security.requireFreshStepUpForOwnerProtectedOperations).toBe(true);
    expect(OQ_VARENTO_TONE_PERSONA_PACK.security.requireExactTenantIdMatch).toBe(true);
    expect(OQ_VARENTO_TONE_PERSONA_PACK.strictMode.emoji).toBe(false);
    expect(OQ_VARENTO_TONE_PERSONA_PACK.truthfulness.neverClaimUnobservedSuccess).toBe(true);
  });

  it("builds a tenant-scoped owner-return report without a secret field", () => {
    const report = buildOwnerReturnReport({
      tenantId: "tenant-a",
      jobId: "job-001",
      status: "PARTIAL",
      completed: ["research"],
      pending: ["owner review"],
      failed: [],
      blocked: ["publication: HOLD"],
      evidence: ["draft-id-123"],
      nextSafeAction: "Review the draft",
    });
    expect(report.tenantId).toBe("tenant-a");
    expect(report.status).toBe("PARTIAL");
    expect(report.secretValuesIncluded).toBe(false);
    expect(report).not.toHaveProperty("secret");
    expect(() => buildOwnerReturnReport({
      tenantId: "", jobId: "job-002", status: "FAILED", completed: [], pending: [], failed: [], blocked: [], evidence: [], nextSafeAction: "Retry safely",
    })).toThrow("REPORT_SCOPE_REQUIRED");
  });
});
