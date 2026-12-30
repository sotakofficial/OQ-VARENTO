import { EMPLOYEE_REGISTRY, type EmployeeCode } from "./registry-23";
export type EmployeeDisplayApprovalStatus = "PENDING_OWNER_APPROVAL" | "APPROVED";
export interface EmployeeDisplayNameRecord { readonly employeeCode: EmployeeCode; readonly display_name: string | null; readonly specialty: string; readonly approvalStatus: EmployeeDisplayApprovalStatus; readonly ownerApprovalQuestion: string; }
/** Display labels are intentionally unset until the owner approves a proposed name. */
export const EMPLOYEE_DISPLAY_NAMES: readonly EmployeeDisplayNameRecord[] = Object.freeze(EMPLOYEE_REGISTRY.map(employee => Object.freeze({
 employeeCode: employee.code, display_name: null, specialty: employee.specialty, approvalStatus: "PENDING_OWNER_APPROVAL" as const,
 ownerApprovalQuestion: `هل تعتمد اسم عرض للموظف ${employee.code} — ${employee.specialty}؟`,
})));
const byCode = new Map(EMPLOYEE_DISPLAY_NAMES.map(record => [record.employeeCode,record]));
export function getEmployeeDisplayNameRecord(code:string):EmployeeDisplayNameRecord{const record=byCode.get(code as EmployeeCode);if(!record)throw new Error("UNKNOWN_EMPLOYEE_DISPLAY_NAME");return record;}
export function getPendingEmployeeDisplayNameQuestions():readonly string[]{return Object.freeze(EMPLOYEE_DISPLAY_NAMES.filter(x=>x.approvalStatus==="PENDING_OWNER_APPROVAL").map(x=>x.ownerApprovalQuestion));}
