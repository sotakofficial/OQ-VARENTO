import { describe, expect, it } from "vitest";
import { assertRegistryIntegrity, assertToolAllowed, canUseTool, EMPLOYEE_REGISTRY, getEmployee, listEmployeesForUser } from "../src/registry-23";

describe("employee registry", () => {
  it("contains exactly 23 unique least-privilege employees", () => {
    expect(() => assertRegistryIntegrity()).not.toThrow();
    expect(EMPLOYEE_REGISTRY).toHaveLength(23);
    expect(new Set(EMPLOYEE_REGISTRY.map((employee) => employee.code)).size).toBe(23);
  });

  it("keeps employee 23 least privileged", () => {
    const employee = getEmployee("EMP-023");
    expect(employee?.allowedTools).toContain("security:patch:prepare");
    expect(canUseTool("EMP-023", "production:deploy")).toBe(false);
    expect(canUseTool("EMP-023", "billing:unlock")).toBe(false);
    expect(() => assertToolAllowed("EMP-023", "production:deploy")).toThrow("EMPLOYEE_TOOL_DENIED_BY_DEFAULT");
  });

  it("does not list locked employees to the user", () => {
    expect(listEmployeesForUser().every((employee) => employee.status !== "LOCKED")).toBe(true);
  });

  it("does not permit automatic tool escalation", () => {
    expect(() => assertToolAllowed("EMP-001", "research:web:read")).toThrow();
  });
});
