import { EMPLOYEE_REGISTRY, type EmployeeDepartment } from "./registry-23";
import { dispatchExecutiveTask, type DispatchStore, type ExecutiveDispatchInput, type DispatchResult } from "./executive-dispatch";

export interface DeputyAssignment {
  department: EmployeeDepartment;
  coordinatorCode: string;
  employeeCodes: readonly string[];
  tenantScoped: true;
  directInternalTools: readonly [];
}
const departmentOrder: readonly EmployeeDepartment[] = Object.freeze([
 "production_content","sales_marketing","projects_channels","partnerships","research_analysis","quality_governance"
]);
const NO_TOOLS = Object.freeze([]) as readonly [];
export const DEPUTY_DISPATCHERS: readonly DeputyAssignment[] = Object.freeze(departmentOrder.map((department) => {
 const employees = EMPLOYEE_REGISTRY.filter((employee) => employee.department === department);
 return Object.freeze({
  department,
  coordinatorCode: employees[0]?.code ?? "CEO_ONLY",
  employeeCodes: Object.freeze(employees.map((employee) => employee.code)),
  tenantScoped: true as const,
  directInternalTools: NO_TOOLS,
 });
}));

function stableIndex(value: string, length: number): number {
 let hash = 2166136261;
 for (let i=0;i<value.length;i++) hash = Math.imul(hash ^ value.charCodeAt(i),16777619);
 return (hash >>> 0) % Math.max(1,length);
}

/** Pure deterministic routing; no request/session state is retained by the CEO or deputies. */
export function chooseDeputy(department: EmployeeDepartment, idempotencyKey: string): string {
 const assignment = DEPUTY_DISPATCHERS.find((item) => item.department === department);
 if (!assignment || assignment.employeeCodes.length === 0) throw new Error("DEPUTY_DEPARTMENT_UNAVAILABLE");
 return assignment.employeeCodes[stableIndex(idempotencyKey,assignment.employeeCodes.length)]!;
}

export async function dispatchThroughDeputy(
 input: ExecutiveDispatchInput & { department: EmployeeDepartment },
 store: DispatchStore,
): Promise<DispatchResult> {
 const employeeCode = chooseDeputy(input.department,input.idempotencyKey);
 return dispatchExecutiveTask({
  ...input,
  payload: { delegateEmployeeCode: employeeCode, task: input.payload },
 },store);
}
