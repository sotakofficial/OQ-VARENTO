import { describe, expect, it } from "vitest";
import { assertRegistryIntegrity, assertToolAllowed, canUseTool, EMPLOYEE_REGISTRY, getEmployee, listEmployeesForUser } from "../src/registry-23";

describe("employee registry", () => {
  it("contains exactly 23 unique least-privilege employees", () => {
    expect(() => assertRegistryIntegrity()).not.toThrow();
    expect(EMPLOYEE_REGISTRY).toHaveLength(23);
    expect(new Set(EMPLOYEE_REGISTRY.map((employee) => employee.code)).size).toBe(23);
    expect(new Set(EMPLOYEE_REGISTRY.map((employee) => employee.department))).toEqual(new Set(["production_content","sales_marketing","projects_channels","partnerships","research_analysis","quality_governance"]));
  });

  it("keeps employee 23 least privileged", () => {
    const employee = getEmployee("EMP-023");
    expect(employee?.allowedTools).toEqual([]);
    expect(employee?.executionAuthority).toBe("CEO_MEDIATED");
    expect(canUseTool("EMP-023", "production:deploy")).toBe(false);
    expect(canUseTool("EMP-023", "billing:unlock")).toBe(false);
    expect(() => assertToolAllowed("EMP-023", "production:deploy")).toThrow("EMPLOYEE_TOOL_DENIED_BY_DEFAULT");
  });

  it("lists all 23 employees for uncapped sandbox preparation without granting tools", () => {
    expect(listEmployeesForUser()).toHaveLength(23);
    expect(listEmployeesForUser().every((employee) => employee.status !== "LOCKED")).toBe(true);
    expect(listEmployeesForUser().every((employee) => Object.values(employee.defaultQuota).every((value) => value === null))).toBe(true);
    expect(listEmployeesForUser().every((employee) => employee.allowedTools.length === 0 && employee.executionAuthority === "CEO_MEDIATED")).toBe(true);
    expect(listEmployeesForUser().every((employee) => employee.requiresOwnerApproval === false)).toBe(true);
    expect(listEmployeesForUser().every((employee) => employee.ownerApprovalRequiredFor.length === 3)).toBe(true);
  });

  it("does not permit automatic tool escalation", () => {
    expect(() => assertToolAllowed("EMP-001", "research:web:read")).toThrow();
  });
});
