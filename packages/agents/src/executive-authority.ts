export const CEO_EXECUTIVE_AUTHORITY = Object.freeze({
  executiveRole: "ceo" as const,
  exclusiveProjectDevelopmentAuthority: true,
  exclusiveInternalSystemAccess: true,
  employeesMustRouteWorkThroughCeo: true,
  employeesMayAccessInternalSystemsDirectly: false,
  employeesMayReceiveCredentials: false,
  ownerFinalApprovalRequiredFor: Object.freeze([
    "direct_financial_action",
    "production_publication",
    "legally_binding_contract",
  ] as const),
  ownerIsFinalApprovalAuthority: true,
  ceoIsOperationalExecutor: true,
  employeePreparatoryWorkOutsideProject: "OPEN" as const,
  employeeExternalExecution: "DENY_BY_DEFAULT" as const,
});
