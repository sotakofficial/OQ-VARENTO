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

type IntentProfile = {
  readonly terms: readonly string[];
  readonly priorityCodes: readonly string[];
  readonly capabilities: readonly PlatformCapabilityId[];
};

const profiles: Record<OwnerCommandRouteProposal["intent"], IntentProfile> = {
  security: {
    terms: ["security", "threat", "vulnerability", "policy", "safety", "rights", "أمن", "ثغرة", "اختراق", "تجاوز", "سلامة", "حقوق"],
    priorityCodes: ["EMP-023", "EMP-012", "EMP-015"],
    capabilities: ["code.test"]
  },
  engineering: {
    terms: ["engineering", "software", "code", "test", "data", "pipeline", "برمجة", "كود", "تطوير", "اختبار", "بيانات"],
    priorityCodes: ["EMP-016", "EMP-017", "EMP-018"],
    capabilities: ["code.develop", "code.test"]
  },
  video_content: {
    terms: ["video", "audio", "script", "story", "creative", "production", "content", "localization", "فيديو", "صوت", "سيناريو", "سكريبت", "هوك", "محتوى", "إنتاج"],
    priorityCodes: ["EMP-004", "EMP-005", "EMP-014", "EMP-006"],
    capabilities: ["video.compose", "content.schedule"]
  },
  growth_partnerships: {
    terms: ["campaign", "growth", "partnership", "monetization", "analytics", "community", "crm", "حملة", "نمو", "شراكة", "عميل", "تسويق", "تحليل"],
    priorityCodes: ["EMP-011", "EMP-013", "EMP-010"],
    capabilities: ["campaigns.manage", "partnerships.crm"]
  },
  design: {
    terms: ["brand", "logo", "identity", "design", "thumbnail", "visual", "هوية", "شعار", "تصميم", "بصري"],
    priorityCodes: ["EMP-007", "EMP-005"],
    capabilities: ["brand.design"]
  },
  research: {
    terms: ["research", "trend", "intelligence", "evidence", "source", "forecast", "بحث", "ترند", "مصادر", "دليل", "توقع"],
    priorityCodes: ["EMP-002", "EMP-021", "EMP-022"],
    capabilities: ["browser.read"]
  },
  general: {
    terms: ["strategy", "operations", "planning", "process", "استراتيجية", "تشغيل", "تخطيط", "إدارة"],
    priorityCodes: ["EMP-001", "EMP-020", "EMP-002"],
    capabilities: ["code.test"]
  }
};

function detectIntent(text: string): OwnerCommandRouteProposal["intent"] {
  if (/security|incident|breach|secret|bypass|اختراق|أمن|سر|تجاوز|ثغرة/.test(text)) return "security";
  if (/code|develop|bug|test|repository|كود|برمجة|تطوير|اختبار|مستودع|إصلاح/.test(text)) return "engineering";
  if (/video|script|hook|voiceover|safe zone|فيديو|سيناريو|سكريبت|تعليق صوتي|هوك/.test(text)) return "video_content";
  if (/campaign|partnership|client|crm|حملة|شراكة|عميل|تسويق/.test(text)) return "growth_partnerships";
  if (/brand|logo|identity|design|هوية|شعار|تصميم/.test(text)) return "design";
  if (/research|trend|evidence|بحث|ترند|مصادر|تحليل/.test(text)) return "research";
  return "general";
}

function rankEmployees(intent: OwnerCommandRouteProposal["intent"]): ProposedEmployeeAssignment[] {
  const profile = profiles[intent];
  const ranked = EMPLOYEE_REGISTRY
    .filter((employee) => intent === "security" || employee.code !== "EMP-023")
    .map((employee) => {
      const searchable = (employee.name + " " + employee.specialty).toLowerCase();
      const matchScore = profile.terms.reduce((score, term) => score + (searchable.includes(term) ? 1 : 0), 0);
      const priorityScore = profile.priorityCodes.includes(employee.code) ? 4 : 0;
      const securityLeadScore = intent === "security" && employee.code === "EMP-023" ? 100 : 0;
      return { employee, score: matchScore + priorityScore + securityLeadScore };
    })
    .sort((left, right) => right.score - left.score || left.employee.code.localeCompare(right.employee.code))
    .slice(0, 4);

  return ranked.map(({ employee }) => ({
    employeeAgentId: employee.code,
    employeeName: employee.name,
    employeeStatus: employee.status,
    role: "employee",
    scopeBinding: "requires_server_tenant_project_employee_validation",
    ownerApprovalRequired: true
  }));
}

export function routeOwnerCommand(command: string): OwnerCommandRouteProposal {
  const text = command.trim().toLowerCase();
  if (!text || text.length > 8000) throw new Error("OWNER_COMMAND_INVALID");
  const intent = detectIntent(text);
  const profile = profiles[intent];
  const requiresFourEyes = profile.capabilities.some((id) => {
    const definition = PLATFORM_CAPABILITY_REGISTRY.find((item) => item.id === id);
    return definition?.state === "locked" || definition?.requiresFourEyes === true;
  }) || intent === "security" || intent === "growth_partnerships" || intent === "engineering";

  return Object.freeze({
    intent,
    capabilities: Object.freeze([...profile.capabilities]),
    employeeAssignments: Object.freeze(rankEmployees(intent)),
    independentProtectionActors: Object.freeze(intent === "security" ? PROTECTION_TEAM_MATRIX.map((team) => team.actorId) : []),
    requiresOwnerApproval: true,
    requiresFourEyes,
    scopeBindingRequired: true,
    executionStarted: false,
    toolGrantsChanged: false,
    mode: "proposal_only"
  });
}

export interface EmployeeExpansionRequest {
  readonly projectId: string;
  readonly specialty: string;
  readonly objective: string;
}

export interface EmployeeExpansionProposal {
  readonly status: "proposal_only";
  readonly projectId: string;
  readonly specialty: string;
  readonly objective: string;
  readonly tenantBinding: "server_authenticated_session";
  readonly employeeAgentId: "server_generated_after_approval";
  readonly requiredScope: readonly ["tenant_id", "project_id", "employee_agent_id"];
  readonly requiresOwnerApproval: true;
  readonly requiresFourEyes: true;
  readonly registryMutation: false;
  readonly executionStarted: false;
}

export function createEmployeeExpansionProposal(request: EmployeeExpansionRequest): EmployeeExpansionProposal {
  const projectId = request.projectId.trim();
  const specialty = request.specialty.trim();
  const objective = request.objective.trim();
  if (!projectId || projectId.length > 128 || !specialty || specialty.length > 120 || !objective || objective.length > 1000) {
    throw new Error("EMPLOYEE_EXPANSION_REQUEST_INVALID");
  }
  return Object.freeze({
    status: "proposal_only",
    projectId,
    specialty,
    objective,
    tenantBinding: "server_authenticated_session",
    employeeAgentId: "server_generated_after_approval",
    requiredScope: Object.freeze(["tenant_id", "project_id", "employee_agent_id"] as const),
    requiresOwnerApproval: true,
    requiresFourEyes: true,
    registryMutation: false,
    executionStarted: false
  });
}
