import { describe, expect, it } from "vitest";
import { EMPLOYEE_REGISTRY } from "../packages/agents/src/registry-23";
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
