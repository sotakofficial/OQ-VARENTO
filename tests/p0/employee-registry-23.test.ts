import { describe, expect, it } from "vitest";
import { EMPLOYEE_REGISTRY, assertRegistryIntegrity } from "../../packages/agents/src/registry-23";

describe("P0 employee role matrix baseline", () => {
  it("preserves the complete ordered EMP-001 through EMP-023 role set", () => {
    expect(() => assertRegistryIntegrity()).not.toThrow();
    expect(EMPLOYEE_REGISTRY.map((employee) => employee.code)).toEqual(
      Array.from({ length: 23 }, (_, index) => `EMP-${String(index + 1).padStart(3, "0")}`)
    );
    expect(new Set(EMPLOYEE_REGISTRY.map((employee) => employee.code)).size).toBe(23);
  });

  it("keeps EMP-023 as the security patch-preparation specialist, not a substitute for independent protection teams", () => {
    expect(EMPLOYEE_REGISTRY[22]).toMatchObject({
      code: "EMP-023",
      name: "Autonomous Security and Vulnerability Patcher",
      status: "BETA_STAGING",
      requiresOwnerApproval: true
    });
    expect(EMPLOYEE_REGISTRY).toHaveLength(23);
    expect(EMPLOYEE_REGISTRY.filter((employee) => employee.code !== "EMP-023")).toHaveLength(22);
  });

  it("keeps every employee owner-approved and prevents security-role privilege escalation", () => {
    expect(EMPLOYEE_REGISTRY.every((employee) => employee.requiresOwnerApproval)).toBe(true);
    const security = EMPLOYEE_REGISTRY[22]!;
    expect(security.allowedTools).toEqual([
      "security:evidence:read",
      "security:test:approved",
      "security:patch:prepare",
      "security:kill-switch:recommend"
    ]);
  });
});
