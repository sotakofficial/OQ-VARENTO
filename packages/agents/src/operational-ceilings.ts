import { EMPLOYEE_REGISTRY, getEmployee } from "./registry-23";
export const OWNER_APPROVAL_BOUNDARIES = Object.freeze([
  "direct_financial_action", "production_publication", "legally_binding_contract",
] as const);
export type OwnerApprovalBoundary = typeof OWNER_APPROVAL_BOUNDARIES[number];
export interface EmployeeOperationalCeiling {
  employeeCode: string; preparatoryWork: "OPEN"; routineTaskLimit: null; parallelWorkLimit: null;
  runtimeLimitSeconds: null; tokenBudgetLimit: null; ownerApprovalRequiredFor: readonly OwnerApprovalBoundary[];
}
/** Opens preparation/research/planning/creative drafts for all 23 employees.
 * Does not grant tools, credentials, external execution, publishing, payouts or contracts.
 */
export const EMPLOYEE_OPERATIONAL_CEILINGS: readonly EmployeeOperationalCeiling[] = Object.freeze(
  EMPLOYEE_REGISTRY.map((employee) => Object.freeze({
    employeeCode: employee.code, preparatoryWork: "OPEN" as const, routineTaskLimit: null,
    parallelWorkLimit: null, runtimeLimitSeconds: null, tokenBudgetLimit: null,
    ownerApprovalRequiredFor: OWNER_APPROVAL_BOUNDARIES,
  }))
);
export function getEmployeeOperationalCeiling(code: string): EmployeeOperationalCeiling | undefined {
  if (!getEmployee(code)) return undefined;
  return EMPLOYEE_OPERATIONAL_CEILINGS.find((item) => item.employeeCode === code);
}
export function canContinuePreparatoryWork(code: string): boolean {
  return getEmployeeOperationalCeiling(code)?.preparatoryWork === "OPEN";
}
