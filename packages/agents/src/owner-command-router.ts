import { EMPLOYEE_REGISTRY, type EmployeeDefinition } from "./registry-23";
import { PLATFORM_CAPABILITY_REGISTRY, type PlatformCapabilityId } from "./platform-capability-registry";
import { PROTECTION_TEAM_MATRIX } from "../../security/src/protection-teams";

export interface ProposedEmployeeAssignment {
  readonly employeeAgentId: string;
  readonly employeeName: string;
  readonly employeeStatus: EmployeeDefinition["status"];
  readonly role: "employee";
  readonly scopeBinding: "requires_server_tenant_project_employee_validation";
  readonly ownerApprovalRequired: true;
}

export interface OwnerCommandRouteProposal {
  readonly intent: "security" | "engineering" | "video_content" | "growth_partnerships" | "design" | "research" | "general";
  readonly capabilities: readonly PlatformCapabilityId[];
  readonly employeeAssignments: readonly ProposedEmployeeAssignment[];
  readonly independentProtectionActors: readonly string[];
  readonly requiresOwnerApproval: true;
  readonly requiresFourEyes: boolean;
  readonly scopeBindingRequired: true;
  readonly executionStarted: false;
  readonly toolGrantsChanged: false;
  readonly mode: "proposal_only";
}

const employeeByCode = (code: string): EmployeeDefinition | undefined => EMPLOYEE_REGISTRY.find((item) => item.code === code);
const ids = (codes: readonly string[]): ProposedEmployeeAssignment[] => codes.flatMap((code) => {
  const employee = employeeByCode(code);
  return employee ? [{
    employeeAgentId: employee.code,
    employeeName: employee.name,
    employeeStatus: employee.status,
    role: "employee" as const,
    scopeBinding: "requires_server_tenant_project_employee_validation" as const,
    ownerApprovalRequired: true as const
  }] : [];
});

export function routeOwnerCommand(command: string): OwnerCommandRouteProposal {
  const text = command.trim().toLowerCase();
  if (!text || text.length > 8000) throw new Error("OWNER_COMMAND_INVALID");

  let intent: OwnerCommandRouteProposal["intent"] = "general";
  let employees: string[] = ["EMP-001", "EMP-002"];
  let capabilities: PlatformCapabilityId[] = ["code.test"];
  let protectionActors: string[] = [];
  let requiresFourEyes = false;

  if (/security|incident|breach|secret|bypass|اختراق|أمن|سر|تجاوز|ثغرة/.test(text)) {
    intent = "security";
    employees = ["EMP-023", "EMP-012", "EMP-015"];
    capabilities = ["code.test"];
    protectionActors = PROTECTION_TEAM_MATRIX.map((team) => team.actorId);
    requiresFourEyes = true;
  } else if (/code|develop|bug|test|repository|كود|برمجة|تطوير|اختبار|مستودع|إصلاح/.test(text)) {
    intent = "engineering";
    employees = ["EMP-016", "EMP-017", "EMP-018"];
    capabilities = ["code.develop", "code.test"];
    requiresFourEyes = true;
  } else if (/video|script|hook|voiceover|safe zone|فيديو|سيناريو|سكريبت|تعليق صوتي|هوك/.test(text)) {
    intent = "video_content";
    employees = ["EMP-004", "EMP-005", "EMP-014", "EMP-007"];
    capabilities = ["video.compose", "content.schedule"];
  } else if (/campaign|partnership|client|crm|حملة|شراكة|عميل|تسويق/.test(text)) {
    intent = "growth_partnerships";
    employees = ["EMP-011", "EMP-013", "EMP-010"];
    capabilities = ["campaigns.manage", "partnerships.crm"];
    requiresFourEyes = true;
  } else if (/brand|logo|identity|design|هوية|شعار|تصميم/.test(text)) {
    intent = "design";
    employees = ["EMP-005", "EMP-007"];
    capabilities = ["brand.design"];
  } else if (/research|trend|evidence|بحث|ترند|مصادر|تحليل/.test(text)) {
    intent = "research";
    employees = ["EMP-002", "EMP-021", "EMP-022"];
    capabilities = ["browser.read"];
  }

  const definitions = capabilities.map((id) => PLATFORM_CAPABILITY_REGISTRY.find((item) => item.id === id)).filter((item) => item !== undefined);
  if (definitions.some((item) => item.state === "locked" || item.requiresFourEyes)) requiresFourEyes = true;

  return Object.freeze({
    intent,
    capabilities: Object.freeze(capabilities),
    employeeAssignments: Object.freeze(ids(employees)),
    independentProtectionActors: Object.freeze(protectionActors),
    requiresOwnerApproval: true,
    requiresFourEyes,
    scopeBindingRequired: true,
    executionStarted: false,
    toolGrantsChanged: false,
    mode: "proposal_only"
  });
}
