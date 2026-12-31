import { EMPLOYEE_REGISTRY, type EmployeeCode } from "./registry-23";

export type EmployeeDisplayApprovalStatus = "PENDING_OWNER_APPROVAL" | "APPROVED";
export interface EmployeeDisplayNameRecord {
  readonly employeeCode: EmployeeCode | "ceo";
  readonly display_name: string;
  readonly specialty: string;
  readonly approvalStatus: EmployeeDisplayApprovalStatus;
  readonly ownerApprovalQuestion: string;
  readonly displayOnly: true;
}

const APPROVED_EMPLOYEE_NAMES: Readonly<Record<string, string>> = Object.freeze({
  "EMP-001": "ياسين", "EMP-002": "سليم", "EMP-003": "آدم",
  "EMP-004": "كريم", "EMP-005": "عمر", "EMP-006": "زياد",
  "EMP-007": "ريان", "EMP-008": "فارس", "EMP-009": "طارق",
  "EMP-010": "نديم", "EMP-011": "حمزة", "EMP-012": "إياد",
  "EMP-013": "أنس", "EMP-014": "جواد", "EMP-015": "ليث",
  "EMP-016": "باسل", "EMP-017": "سامر", "EMP-018": "هادي",
  "EMP-019": "مازن", "EMP-020": "رائد", "EMP-021": "تيم",
  "EMP-022": "سيف", "EMP-023": "نادر",
});

export const EMPLOYEE_DISPLAY_NAMES: readonly EmployeeDisplayNameRecord[] = Object.freeze([
  ...EMPLOYEE_REGISTRY.map((employee) => Object.freeze({
    employeeCode: employee.code,
    display_name: APPROVED_EMPLOYEE_NAMES[employee.code] ?? employee.code,
    specialty: employee.specialty,
    approvalStatus: "APPROVED" as const,
    ownerApprovalQuestion: "",
    displayOnly: true as const,
  })),
  Object.freeze({
    employeeCode: "ceo" as const,
    display_name: "سراج",
    specialty: "CEO_MEDIATED executive display identity",
    approvalStatus: "APPROVED" as const,
    ownerApprovalQuestion: "",
    displayOnly: true as const,
  }),
]);

const byCode = new Map(EMPLOYEE_DISPLAY_NAMES.map((record) => [record.employeeCode, record]));
export function getEmployeeDisplayNameRecord(code: string): EmployeeDisplayNameRecord {
  const record = byCode.get(code as EmployeeCode | "ceo");
  if (!record) throw new Error("UNKNOWN_EMPLOYEE_DISPLAY_NAME");
  return record;
}
export function getPendingEmployeeDisplayNameQuestions(): readonly string[] {
  return Object.freeze([]);
}
export const CEO_DISPLAY_NAME_APPROVAL = Object.freeze({
  employeeCode: "ceo" as const,
  display_name: "سراج",
  approvalStatus: "APPROVED" as const,
  displayOnly: true as const,
});
