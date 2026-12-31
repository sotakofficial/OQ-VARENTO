import { describe, expect, it } from "vitest";
import { EMPLOYEE_REGISTRY, assertRegistryIntegrity } from "../packages/agents/src/registry-23";
import { PROTECTION_ROLE_REGISTRY, assertProtectionRolesFailClosed } from "../packages/agents/src/protection-registry";

describe("OQ VARENTO workforce status registry", () => {
  it("exposes all 23 employees for preparation while retaining sandbox/staging-only lifecycle states", () => {
    assertRegistryIntegrity();
    expect(EMPLOYEE_REGISTRY).toHaveLength(23);
    expect(EMPLOYEE_REGISTRY.filter((employee) => employee.status === "SANDBOX_MOCK")).toHaveLength(19);
    expect(EMPLOYEE_REGISTRY.filter((employee) => employee.status === "BETA_STAGING")).toHaveLength(4);
    expect(EMPLOYEE_REGISTRY.filter((employee) => employee.status === "LOCKED")).toHaveLength(0);
    expect(EMPLOYEE_REGISTRY.find((employee) => employee.code === "EMP-023")?.name).toBe("Autonomous Security and Vulnerability Patcher");
  });

  it("keeps the five protection roles independent and grants none of them execution tools", () => {
    assertProtectionRolesFailClosed();
    expect(PROTECTION_ROLE_REGISTRY.map((role) => role.id)).toEqual([
      "SEC-DLP-001",
      "SEC-COMPLIANCE-001",
      "SEC-REDTEAM-001",
      "SEC-ESCALATION-001",
      "SEC-HONEYPOT-001"
    ]);
    expect(PROTECTION_ROLE_REGISTRY.every((role) => role.allowedTools.length === 0)).toBe(true);
    expect(PROTECTION_ROLE_REGISTRY.find((role) => role.id === "SEC-ESCALATION-001")?.status).toBe("HOLD");
  });
});
