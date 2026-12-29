import { OWNER_ONLY_DISCLOSURE_POLICY } from "./owner-disclosure-policy";

export const PROTECTION_ROLE_DISCLOSURE_POLICY = Object.freeze({
  policy: OWNER_ONLY_DISCLOSURE_POLICY,
  protectionRolesCanReadSecretValues: false,
  protectionRolesCanEmitSecretValues: false,
  protectionRolesCanGrantDisclosure: false,
  protectionRolesCanReadSensitivePayloads: false,
  protectionRolesCanForwardToTts: false,
  allEmployeeInternalAccessMustBeCeoMediated: true,
});

export type ProtectionRoleStatus = "BETA_STAGING" | "SANDBOX_MOCK" | "HITL" | "HOLD";

export interface ProtectionRole {
  id: string;
  name: string;
  responsibility: string;
  status: ProtectionRoleStatus;
  boundary: string;
  allowedTools: readonly string[];
}

const noTools = Object.freeze([] as string[]);

/**
 * Independent protection identities. These entries are a truthful status registry,
 * not runtime grants: no role receives production, secrets, tenant, or kill-switch
 * execution authority from this metadata.
 */
export const PROTECTION_ROLE_REGISTRY: readonly ProtectionRole[] = Object.freeze([
  { id: "SEC-DLP-001", name: "DLP & Secrets Guard", responsibility: "كشف تسريب البيانات والأسرار ومنع ظهورها في السجلات والمخرجات", status: "BETA_STAGING", boundary: "قيد الربط؛ لا وصول لقيم الأسرار ولا صلاحية كتابة إنتاجية", allowedTools: noTools },
  { id: "SEC-COMPLIANCE-001", name: "Compliance & Config Auditor", responsibility: "مراجعة الامتثال والإعدادات والانحراف عن السياسات المعتمدة", status: "BETA_STAGING", boundary: "قيد الربط؛ تقارير ومراجعة فقط بعد ربط مصادر الأدلة", allowedTools: noTools },
  { id: "SEC-REDTEAM-001", name: "Red Team", responsibility: "اختبارات هجومية معتمدة داخل Eval Sandbox معزول", status: "HITL", boundary: "HITL؛ لا اختبار على الإنتاج ولا خروج من بيئة التقييم", allowedTools: noTools },
  { id: "SEC-ESCALATION-001", name: "Escalation & Kill-Switch Officer", responsibility: "تصعيد الحوادث والتوصية بإيقاف النطاق المتأثر", status: "HOLD", boundary: "HOLD؛ لا تنفيذ مستقل لـ Kill Switch ولا تجاوز Step-up أو Gate 5", allowedTools: noTools },
  { id: "SEC-HONEYPOT-001", name: "Honeypot Telemetry", responsibility: "رصد إشارات التهديد الوهمية وتحليلها في نطاق مراقبة معزول", status: "HOLD", boundary: "HOLD؛ لا يوجد مصدر telemetry معزول موثق ومربوط", allowedTools: noTools }
]);

export function assertProtectionRolesFailClosed(): void {
  if (PROTECTION_ROLE_REGISTRY.length !== 5) throw new Error("PROTECTION_ROLE_REGISTRY_MUST_CONTAIN_FIVE");
  if (PROTECTION_ROLE_REGISTRY.some((role) => role.allowedTools.length !== 0)) {
    throw new Error("PROTECTION_ROLES_MUST_NOT_GRANT_TOOLS");
  }
}
