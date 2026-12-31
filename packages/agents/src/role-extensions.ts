import type { EmployeeDepartment } from "./registry-23";
export interface OptionalRoleExtension {
  roleId: string; title: string; department: EmployeeDepartment;
  state: "SANDBOX_MOCK" | "HOLD"; directInternalTools: readonly [];
  executionAuthority: "CEO_MEDIATED";
  ownerApprovalRequiredFor: readonly ["direct_financial_action","production_publication","legally_binding_contract"];
}
const NO_TOOLS = Object.freeze([]) as readonly [];
const BOUNDARIES = Object.freeze(["direct_financial_action","production_publication","legally_binding_contract"] as const);
export const OPTIONAL_ROLE_EXTENSIONS: readonly OptionalRoleExtension[] = Object.freeze([
 { roleId:"ROLE-LEGAL-COMPLIANCE-REVIEW",title:"Legal and Compliance Review Specialist",department:"quality_governance",state:"HOLD",directInternalTools:NO_TOOLS,executionAuthority:"CEO_MEDIATED",ownerApprovalRequiredFor:BOUNDARIES },
 { roleId:"ROLE-CUSTOMER-SUPPORT-OPERATIONS",title:"Customer Support Operations Specialist",department:"projects_channels",state:"SANDBOX_MOCK",directInternalTools:NO_TOOLS,executionAuthority:"CEO_MEDIATED",ownerApprovalRequiredFor:BOUNDARIES },
 { roleId:"ROLE-CHANNEL-PARTNERSHIP-OUTREACH",title:"Channel and Partnership Outreach Specialist",department:"partnerships",state:"SANDBOX_MOCK",directInternalTools:NO_TOOLS,executionAuthority:"CEO_MEDIATED",ownerApprovalRequiredFor:BOUNDARIES },
 { roleId:"ROLE-SECURITY-PRIVACY-ENGINEER",title:"Security and Privacy Engineering Specialist",department:"quality_governance",state:"HOLD",directInternalTools:NO_TOOLS,executionAuthority:"CEO_MEDIATED",ownerApprovalRequiredFor:BOUNDARIES },
]);
