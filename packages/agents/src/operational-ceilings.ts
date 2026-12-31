import { EMPLOYEE_REGISTRY, EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, getEmployee } from "./registry-23";
import { CEO_EXECUTIVE_AUTHORITY } from "./executive-authority";
export { CEO_EXECUTIVE_AUTHORITY };
export const OWNER_APPROVAL_BOUNDARIES = EMPLOYEE_OWNER_APPROVAL_BOUNDARIES;
export type OwnerApprovalBoundary = typeof OWNER_APPROVAL_BOUNDARIES[number];
export interface EmployeeOperationalCeiling {
  employeeCode: string; preparatoryWork: "OPEN"; routineTaskLimit: null; parallelWorkLimit: null;
  runtimeLimitSeconds: null; tokenBudgetLimit: null; executionAuthority: "CEO_MEDIATED"; ownerApprovalRequiredFor: readonly OwnerApprovalBoundary[];
}
/** Opens preparation/research/planning/creative drafts for all 23 employees.
 * Does not grant tools, credentials, external execution, publishing, payouts or contracts.
 */
export const EMPLOYEE_OPERATIONAL_CEILINGS: readonly EmployeeOperationalCeiling[] = Object.freeze(
  EMPLOYEE_REGISTRY.map((employee) => Object.freeze({
    employeeCode: employee.code, executionAuthority: "CEO_MEDIATED" as const, preparatoryWork: "OPEN" as const, routineTaskLimit: null,
    parallelWorkLimit: null, runtimeLimitSeconds: null, tokenBudgetLimit: null,
    ownerApprovalRequiredFor: OWNER_APPROVAL_BOUNDARIES,
  }))
);
export function getEmployeeOperationalCeiling(code: string): EmployeeOperationalCeiling | undefined {
  if (!getEmployee(code)) return undefined;
  return EMPLOYEE_OPERATIONAL_CEILINGS.find((item) => item.employeeCode === code);
}
export const SHARED_TESTING_DAILY_NEURON_BUDGET = 8000;
export const DATABASE_PARALLELISM_CONSTRAINT = Object.freeze({ migration: "0020", minimum: 1, maximum: 20, requiresSeparateMigrationToChange: true });
export function canContinuePreparatoryWork(code: string): boolean {
  return getEmployeeOperationalCeiling(code)?.preparatoryWork === "OPEN";
}
