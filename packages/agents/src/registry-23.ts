export type EmployeeStatus = "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
export type EmployeeCode = `EMP-${string}`;
export type EmployeeDepartment = "production_content" | "sales_marketing" | "projects_channels" | "partnerships" | "research_analysis" | "quality_governance";
export type OwnerApprovalBoundary = "direct_financial_action" | "production_publication" | "legally_binding_contract";
export const EMPLOYEE_OWNER_APPROVAL_BOUNDARIES: readonly OwnerApprovalBoundary[] = Object.freeze(["direct_financial_action","production_publication","legally_binding_contract"]);

export interface EmployeeDefinition {
  code: EmployeeCode;
  name: string;
  specialty: string;
  department: EmployeeDepartment;
  allowedTools: readonly string[];
  defaultQuota: Readonly<{ tasksPerDay: number | null; maxParallel: number | null; maxRuntimeSeconds: number | null; maxTokens: number | null }>;
  requiresOwnerApproval: false;
  ownerApprovalRequiredFor: readonly OwnerApprovalBoundary[];
  ownerOnlyDisclosureRequired: true;
  executionAuthority: "CEO_MEDIATED";
  status: EmployeeStatus;
}

/** null means no routine/quantitative operating ceiling; safety and owner approvals remain enforced. */
const quota = (_tasksPerDay: number, _maxParallel: number, _maxRuntimeSeconds: number, _maxTokens: number) =>
  Object.freeze({ tasksPerDay: null, maxParallel: null, maxRuntimeSeconds: null, maxTokens: null });

const denyByDefault = Object.freeze([] as string[]);

export const EMPLOYEE_REGISTRY: readonly EmployeeDefinition[] = Object.freeze([
  { code: "EMP-001", name: "Strategy Lead", specialty: "Channel strategy and operating plans", department: "projects_channels", allowedTools: denyByDefault, defaultQuota: quota(4, 1, 300, 12000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-002", name: "Trend and Research Analyst", specialty: "Trend discovery, source research, evidence synthesis", department: "research_analysis", allowedTools: denyByDefault, defaultQuota: quota(8, 2, 240, 10000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-003", name: "Content Planner", specialty: "Editorial calendars and content planning", department: "production_content", allowedTools: denyByDefault, defaultQuota: quota(8, 2, 240, 10000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-004", name: "Scriptwriter and Story Editor", specialty: "Scripts, story structure, dialogue and narrative editing", department: "production_content", allowedTools: denyByDefault, defaultQuota: quota(10, 2, 300, 14000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-005", name: "Creative Producer", specialty: "Creative direction, production briefs and shot plans", department: "production_content", allowedTools: denyByDefault, defaultQuota: quota(6, 2, 300, 12000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-006", name: "Video and Audio Editor", specialty: "Video and audio edit planning and quality review", department: "production_content", allowedTools: denyByDefault, defaultQuota: quota(4, 1, 600, 12000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-007", name: "Thumbnail and Design Specialist", specialty: "Thumbnail, graphic and visual design briefs", department: "production_content", allowedTools: denyByDefault, defaultQuota: quota(8, 2, 300, 10000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-008", name: "SEO and Metadata Specialist", specialty: "Search optimization, metadata and structured content", department: "sales_marketing", allowedTools: denyByDefault, defaultQuota: quota(10, 2, 180, 8000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-009", name: "Publishing and Scheduling Operator", specialty: "Publishing packages and schedule preparation", department: "projects_channels", allowedTools: denyByDefault, defaultQuota: quota(4, 1, 180, 6000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-010", name: "Community Manager", specialty: "Community response drafts and moderation triage", department: "projects_channels", allowedTools: denyByDefault, defaultQuota: quota(12, 2, 180, 8000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-011", name: "Analytics and Growth Analyst", specialty: "Performance analysis, measurement and growth experiments", department: "sales_marketing", allowedTools: denyByDefault, defaultQuota: quota(6, 2, 240, 10000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-012", name: "Safety, Copyright and Policy Reviewer", specialty: "Safety, rights, policy and claims review", department: "quality_governance", allowedTools: denyByDefault, defaultQuota: quota(8, 2, 240, 10000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "BETA_STAGING" },
  { code: "EMP-013", name: "Monetization and Partnerships Analyst", specialty: "Monetization analysis and partnership research", department: "partnerships", allowedTools: denyByDefault, defaultQuota: quota(4, 1, 180, 8000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-014", name: "Repurposing and Localization Specialist", specialty: "Content adaptation, translation and localization", department: "production_content", allowedTools: denyByDefault, defaultQuota: quota(10, 2, 240, 10000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-015", name: "Channel QA Auditor", specialty: "Independent channel deliverable quality audits", department: "quality_governance", allowedTools: denyByDefault, defaultQuota: quota(8, 2, 180, 8000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "BETA_STAGING" },
  { code: "EMP-016", name: "Software Engineering Specialist", specialty: "Application engineering and code review", department: "quality_governance", allowedTools: denyByDefault, defaultQuota: quota(4, 1, 600, 16000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-017", name: "Quality Assurance Engineer", specialty: "Test design, regression analysis and acceptance validation", department: "quality_governance", allowedTools: denyByDefault, defaultQuota: quota(6, 2, 360, 12000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "BETA_STAGING" },
  { code: "EMP-018", name: "Data Engineering Specialist", specialty: "Data modelling, pipelines and data quality", department: "quality_governance", allowedTools: denyByDefault, defaultQuota: quota(4, 1, 360, 12000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-019", name: "Finance Operations Specialist", specialty: "Financial operations analysis and reconciliation preparation", department: "sales_marketing", allowedTools: denyByDefault, defaultQuota: quota(3, 1, 180, 6000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-020", name: "Operations Specialist", specialty: "Operational planning, process design and service readiness", department: "projects_channels", allowedTools: denyByDefault, defaultQuota: quota(6, 2, 240, 9000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-021", name: "Research Specialist", specialty: "Cross-domain research and evidence validation", department: "research_analysis", allowedTools: denyByDefault, defaultQuota: quota(8, 2, 240, 10000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-022", name: "Trend Intelligence Specialist", specialty: "Trend signals, forecasting and opportunity analysis", department: "research_analysis", allowedTools: denyByDefault, defaultQuota: quota(8, 2, 240, 10000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "SANDBOX_MOCK" },
  { code: "EMP-023", name: "Autonomous Security and Vulnerability Patcher", specialty: "Threat modelling, security review, tenant-isolation verification, approved security tests and patch preparation", department: "quality_governance", allowedTools: denyByDefault, defaultQuota: quota(2, 1, 300, 8000), requiresOwnerApproval: false, ownerApprovalRequiredFor: EMPLOYEE_OWNER_APPROVAL_BOUNDARIES, ownerOnlyDisclosureRequired: true, executionAuthority: "CEO_MEDIATED", status: "BETA_STAGING" }
]);

const registryByCode = new Map(EMPLOYEE_REGISTRY.map((employee) => [employee.code, employee]));
const forbiddenCapabilities = new Set([
  "billing:unlock", "billing:charge", "billing:subscription:create", "billing:rent",
  "marketplace:payout", "wallet:withdraw", "secrets:read", "credentials:grant",
  "owner:impersonate", "owner:approval:sign", "repository:merge", "production:deploy",
  "production:write", "policy:escalate", "tools:grant", "tools:escalate"
]);

export function getEmployee(code: string): EmployeeDefinition | undefined {
  return registryByCode.get(code as EmployeeCode);
}

export function canUseTool(code: string, tool: string, statusOverride?: EmployeeStatus): boolean {
  const employee = getEmployee(code);
  if (!employee || forbiddenCapabilities.has(tool)) return false;
  const status = statusOverride ?? employee.status;
  if (status === "LOCKED") return false;
  return employee.allowedTools.includes(tool);
}

export function assertToolAllowed(code: string, tool: string, statusOverride?: EmployeeStatus): void {
  if (!canUseTool(code, tool, statusOverride)) {
    throw new Error("EMPLOYEE_TOOL_DENIED_BY_DEFAULT");
  }
}

export function assertNoToolEscalation(
  code: string,
  requestedTools: readonly string[],
  approvedTools: readonly string[]
): void {
  const employee = getEmployee(code);
  if (!employee) throw new Error("UNKNOWN_EMPLOYEE");
  const approved = new Set(approvedTools);
  for (const tool of requestedTools) {
    if (!approved.has(tool) || !employee.allowedTools.includes(tool) || forbiddenCapabilities.has(tool)) {
      throw new Error("AUTOMATIC_TOOL_ESCALATION_BLOCKED");
    }
  }
}

export function listEmployeesForUser(): readonly EmployeeDefinition[] {
  return EMPLOYEE_REGISTRY;
}

export function assertRegistryIntegrity(): void {
  if (EMPLOYEE_REGISTRY.length !== 23) throw new Error("EMPLOYEE_REGISTRY_MUST_CONTAIN_23");
  const codes = new Set(EMPLOYEE_REGISTRY.map((employee) => employee.code));
  if (codes.size !== 23 || !codes.has("EMP-023")) throw new Error("EMPLOYEE_REGISTRY_CODE_COLLISION");
  for (const employee of EMPLOYEE_REGISTRY) {
    if (employee.allowedTools.some((tool) => forbiddenCapabilities.has(tool))) {
      throw new Error("FORBIDDEN_TOOL_IN_EMPLOYEE_REGISTRY");
    }
    if (employee.requiresOwnerApproval !== false) throw new Error("PREPARATORY_WORK_MUST_NOT_REQUIRE_OWNER_APPROVAL");
    if (EMPLOYEE_OWNER_APPROVAL_BOUNDARIES.some((boundary) => !employee.ownerApprovalRequiredFor.includes(boundary))) throw new Error("HIGH_IMPACT_OWNER_APPROVAL_BOUNDARIES_REQUIRED");
    if (employee.ownerOnlyDisclosureRequired !== true) throw new Error("OWNER_ONLY_DISCLOSURE_POLICY_REQUIRED_FOR_EMPLOYEES");
    if (employee.executionAuthority !== "CEO_MEDIATED" || employee.allowedTools.length !== 0) throw new Error("EMPLOYEE_DIRECT_INTERNAL_ACCESS_FORBIDDEN");
    if (!["production_content","sales_marketing","projects_channels","partnerships","research_analysis","quality_governance"].includes(employee.department)) throw new Error("EMPLOYEE_DEPARTMENT_REQUIRED");
  }
}
