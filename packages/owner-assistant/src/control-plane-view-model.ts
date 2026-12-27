export type RiskSeverity = "critical" | "high" | "medium" | "info";

export interface RawAuditEvent {
  readonly id?: unknown;
  readonly event_type?: unknown;
  readonly resource_type?: unknown;
  readonly resource_id?: unknown;
  readonly created_at?: unknown;
  readonly project_id?: unknown;
  readonly project_name?: unknown;
  readonly employee_agent_id?: unknown;
  readonly employee_name?: unknown;
  readonly scope_verified?: unknown;
}

export interface SafeRiskEvent {
  readonly id: string;
  readonly eventType: string;
  readonly resourceType: string;
  readonly resourceId: string | null;
  readonly createdAt: string;
  readonly projectId: string | null;
  readonly projectName: string | null;
  readonly employeeAgentId: string | null;
  readonly employeeName: string | null;
  readonly impact: string;
  readonly severity: RiskSeverity;
  readonly evidenceSha256State: "not_attached";
  readonly sourceState: "connected";
  readonly recommendation: "review" | "isolate_and_escalate" | "verify_approval";
}

export interface RawWorkspaceRun {
  readonly id?: unknown;
  readonly employee_agent_id?: unknown;
  readonly project_id?: unknown;
  readonly employee_name?: unknown;
  readonly project_name?: unknown;
  readonly status?: unknown;
  readonly started_at?: unknown;
  readonly finished_at?: unknown;
  readonly scope_verified?: unknown;
}

export interface SafeWorkspaceRun {
  readonly id: string;
  readonly employeeAgentId: string;
  readonly projectId: string;
  readonly employeeName: string;
  readonly projectName: string;
  readonly status: "queued" | "running" | "succeeded" | "failed" | "cancelled" | "unknown";
  readonly startedAt: string | null;
  readonly finishedAt: string | null;
  readonly scopeVerified: true;
  readonly sourceState: "connected";
}

const safeText = (value: unknown, max = 160): string => typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";
const isoOrNull = (value: unknown): string | null => {
  const text = safeText(value, 40);
  return text && Number.isFinite(Date.parse(text)) ? text : null;
};

export function toSafeRiskEvent(input: RawAuditEvent): SafeRiskEvent | null {
  const id = safeText(input.id, 128);
  const eventType = safeText(input.event_type, 120);
  const resourceType = safeText(input.resource_type, 80);
  const createdAt = isoOrNull(input.created_at);
  if (!id || !eventType || !resourceType || !createdAt) return null;
  const kind = eventType.toLowerCase();
  const severity: RiskSeverity = /bypass|scope_mismatch|tenant_mismatch|signature_invalid|replay|unauthorized|kill_switch_activated/.test(kind)
    ? "critical"
    : /denied|rejected|failed|security|step_up/.test(kind)
      ? "high"
      : /approval|policy|mfa/.test(kind) ? "medium" : "info";
  const recommendation: SafeRiskEvent["recommendation"] = severity === "critical"
    ? "isolate_and_escalate"
    : /approval|signature|step_up/.test(kind) ? "verify_approval" : "review";
  const resourceId = safeText(input.resource_id, 128);
  const projectId = safeText(input.project_id, 128);
  const employeeAgentId = safeText(input.employee_agent_id, 128);
  const hasTripleScope = input.scope_verified === true && Boolean(projectId && employeeAgentId);
  const impact = severity === "critical"
    ? "احتمال تجاوز صلاحية أو تعارض نطاق؛ يلزم عزل المراجعة وتصعيدها بشريًا."
    : severity === "high"
      ? "رفض أو فشل أمني مسجل؛ راجع السبب وسجل الاعتماد."
      : severity === "medium"
        ? "حدث سياسة أو موافقة يحتاج مراجعة سياقه."
        : "حدث تدقيق معلوماتي؛ لا توجد إشارة خطر مصنفة.";
  return Object.freeze({
    id, eventType, resourceType, resourceId: resourceId || null, createdAt,
    projectId: hasTripleScope ? projectId : null,
    projectName: hasTripleScope ? safeText(input.project_name, 100) || null : null,
    employeeAgentId: hasTripleScope ? employeeAgentId : null,
    employeeName: hasTripleScope ? safeText(input.employee_name, 100) || null : null,
    impact, severity, evidenceSha256State: "not_attached", sourceState: "connected", recommendation
  });
}

export interface RawWorkspaceAssignment {
  readonly id?: unknown;
  readonly employee_agent_id?: unknown;
  readonly project_id?: unknown;
  readonly employee_name?: unknown;
  readonly project_name?: unknown;
  readonly status?: unknown;
  readonly updated_at?: unknown;
  readonly scope_verified?: unknown;
}

export interface SafeWorkspaceAssignment {
  readonly id: string;
  readonly employeeAgentId: string;
  readonly projectId: string;
  readonly employeeName: string;
  readonly projectName: string;
  readonly status: "queued" | "running" | "done" | "blocked" | "failed" | "cancelled" | "unknown";
  readonly updatedAt: string | null;
  readonly scopeVerified: true;
  readonly sourceState: "connected";
}

const allowedAssignmentStatuses = new Set(["queued", "running", "done", "blocked", "failed", "cancelled"]);
export function toSafeWorkspaceAssignment(input: RawWorkspaceAssignment): SafeWorkspaceAssignment | null {
  const id = safeText(input.id, 128);
  const employeeAgentId = safeText(input.employee_agent_id, 128);
  const projectId = safeText(input.project_id, 128);
  const employeeName = safeText(input.employee_name, 100);
  const projectName = safeText(input.project_name, 100);
  const rawStatus = safeText(input.status, 32).toLowerCase();
  if (!id || !employeeAgentId || !projectId || !employeeName || !projectName || input.scope_verified !== true) return null;
  return Object.freeze({
    id, employeeAgentId, projectId, employeeName, projectName,
    status: allowedAssignmentStatuses.has(rawStatus) ? rawStatus as SafeWorkspaceAssignment["status"] : "unknown",
    updatedAt: isoOrNull(input.updated_at),
    scopeVerified: true,
    sourceState: "connected"
  });
}

const allowedRunStatuses = new Set(["queued", "running", "succeeded", "failed", "cancelled"]);
export function toSafeWorkspaceRun(input: RawWorkspaceRun): SafeWorkspaceRun | null {
  if (input.scope_verified !== true) return null;
  const id = safeText(input.id, 128);
  const employeeAgentId = safeText(input.employee_agent_id, 128);
  const projectId = safeText(input.project_id, 128);
  const employeeName = safeText(input.employee_name, 100);
  const projectName = safeText(input.project_name, 100);
  const rawStatus = safeText(input.status, 32).toLowerCase();
  if (!id || !employeeAgentId || !projectId || !employeeName || !projectName || input.scope_verified !== true) return null;
  return Object.freeze({
    id, employeeAgentId, projectId, employeeName, projectName,
    status: allowedRunStatuses.has(rawStatus) ? rawStatus as SafeWorkspaceRun["status"] : "unknown",
    startedAt: isoOrNull(input.started_at),
    finishedAt: isoOrNull(input.finished_at),
    scopeVerified: true,
    sourceState: "connected"
  });
}

export function riskActionLabel(event: SafeRiskEvent): string {
  if (event.recommendation === "isolate_and_escalate") return "عزل ومراجعة مستقلة — لا يُنفّذ تلقائيًا";
  if (event.recommendation === "verify_approval") return "التحقق من الموافقة والتوقيع";
  return "مراجعة الأدلة والسياق";
}

export interface RegistryIntegrityReport {
  readonly state: "healthy" | "issue";
  readonly issues: readonly string[];
}

export function checkRegistryIntegrity(employeeIds: readonly string[], protectionActorIds: readonly string[]): RegistryIntegrityReport {
  const issues: string[] = [];
  if (employeeIds.length < 23) issues.push("EMPLOYEE_COUNT_BELOW_BASELINE");
  if (new Set(employeeIds).size !== employeeIds.length) issues.push("EMPLOYEE_ID_DUPLICATE");
  if (employeeIds.filter((id) => id === "EMP-023").length !== 1) issues.push("EMP-023_IDENTITY_INVALID");
  if (protectionActorIds.length < 5) issues.push("PROTECTION_TEAM_COUNT_BELOW_BASELINE");
  if (new Set(protectionActorIds).size !== protectionActorIds.length) issues.push("PROTECTION_ACTOR_DUPLICATE");
  if (protectionActorIds.some((id) => employeeIds.includes(id))) issues.push("EMPLOYEE_PROTECTION_ID_COLLISION");
  return Object.freeze({ state: issues.length ? "issue" : "healthy", issues: Object.freeze(issues) });
}
