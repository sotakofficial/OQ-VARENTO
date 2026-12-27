export type ChannelActionKind = "schedule" | "publish" | "monetization_request";
export type GateStatus = "PASS" | "HOLD";

export interface ChannelTripleScope {
  tenant_id: string;
  project_id: string;
  employee_agent_id: string;
}

export const PASS_HOLD_CHECKLIST_ID = "im_99ed9e0644bc780d";

export const CHANNEL_GATE_CRITERIA = [
  { id: "CHN-G-01", description: "The content provides clear editorial value for its intended audience." },
  { id: "CHN-G-02", description: "No competitor watermark or unauthorized third-party branding is present." },
  { id: "CHN-G-03", description: "All audio, music, and sound effects have documented usage rights or licenses." },
  { id: "CHN-G-04", description: "Audio is intelligible and captions remain inside platform safe zones." },
  { id: "CHN-G-05", description: "Caption, claims, metadata, and hashtags are accurate and relevant." },
  { id: "CHN-G-06", description: "Required AI-generated, altered-media, sponsorship, or other disclosures are present." },
  { id: "CHN-G-07", description: "Rights, consent, policy, and warning records are clean and reviewed." },
  { id: "CHN-G-08", description: "The opening hook is effective within 0–3 seconds and visual elements respect safe zones." },
  { id: "CHN-G-09", description: "Pass/Hold review notes are documented and closed with an auditable disposition." }
] as const;

export type ChannelGateCriterionId = (typeof CHANNEL_GATE_CRITERIA)[number]["id"];

export interface ChannelGateEvidence {
  criterion_id: ChannelGateCriterionId;
  passed: boolean;
  evidence_ref: string;
}

export interface PassHoldGateRecord {
  checklist_id: string;
  gate_status: GateStatus;
  audit_ref: string;
  reviewed_at: string;
  reviewed_by: string;
  four_eyes_reviewer_id: string;
  notes_closed: boolean;
  items: ChannelGateEvidence[];
}

export interface GatedChannelActionContext<TPayload = unknown> {
  action: ChannelActionKind;
  scope: Readonly<ChannelTripleScope>;
  payload: TPayload;
  gate: PassHoldGateRecord;
  audit_ref: string;
}

export interface ChannelGateAuditEvent {
  event_type: "channel_gate_decision";
  action: ChannelActionKind;
  scope: Readonly<ChannelTripleScope>;
  gate_status: GateStatus;
  audit_ref: string;
  reason_codes: readonly string[];
  reviewed_by: string;
  four_eyes_reviewer_id: string;
  created_at: string;
}

export interface GatedActionRequest<TPayload = unknown> {
  action: ChannelActionKind;
  scope: ChannelTripleScope;
  payload: TPayload;
  gate: PassHoldGateRecord;
  writeAudit: (event: ChannelGateAuditEvent) => Promise<void>;
}

export interface GatedActionResult<TResult = unknown> {
  action: ChannelActionKind;
  gate_status: GateStatus;
  executed: boolean;
  audit_ref: string;
  reason_codes: string[];
  result?: TResult;
}

export type ChannelActionExecutor<TPayload, TResult> =
  (context: GatedChannelActionContext<TPayload>) => Promise<TResult> | TResult;

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
const CRITERION_IDS = new Set<string>(CHANNEL_GATE_CRITERIA.map((criterion) => criterion.id));

function isNonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validateScope(scope: ChannelTripleScope): string[] {
  if (!scope || typeof scope !== "object") return ["TRIPLE_SCOPE_MISSING"];
  const reasons: string[] = [];
  for (const key of ["tenant_id", "project_id", "employee_agent_id"] as const) {
    if (!isNonEmpty(scope[key]) || !ID_PATTERN.test(scope[key].trim())) {
      reasons.push("TRIPLE_SCOPE_INVALID_" + key.toUpperCase());
    }
  }
  return reasons;
}

function validateGate(gate: PassHoldGateRecord): string[] {
  if (!gate || typeof gate !== "object") return ["GATE_RECORD_MISSING"];
  const reasons: string[] = [];

  if (gate.checklist_id !== PASS_HOLD_CHECKLIST_ID) reasons.push("CHECKLIST_ID_MISMATCH");
  if (gate.gate_status === "HOLD") reasons.push("GATE_STATUS_HOLD");
  else if (gate.gate_status !== "PASS") reasons.push("GATE_STATUS_INVALID");
  if (!isNonEmpty(gate.audit_ref)) reasons.push("AUDIT_REF_MISSING");
  if (!isNonEmpty(gate.reviewed_at) || !Number.isFinite(Date.parse(gate.reviewed_at))) {
    reasons.push("REVIEW_DATE_INVALID");
  }
  if (!isNonEmpty(gate.reviewed_by)) reasons.push("REVIEWER_MISSING");
  if (!isNonEmpty(gate.four_eyes_reviewer_id)) reasons.push("FOUR_EYES_REVIEWER_MISSING");
  else if (isNonEmpty(gate.reviewed_by) && gate.four_eyes_reviewer_id.trim() === gate.reviewed_by.trim()) {
    reasons.push("FOUR_EYES_REVIEWER_NOT_INDEPENDENT");
  }
  if (gate.notes_closed !== true) reasons.push("REVIEW_NOTES_OPEN");

  if (!Array.isArray(gate.items)) {
    reasons.push("CHECKLIST_ITEMS_MISSING");
    return reasons;
  }

  const seen = new Set<string>();
  for (const item of gate.items) {
    if (!item || typeof item !== "object" || !isNonEmpty(item.criterion_id)) {
      reasons.push("CHECKLIST_ITEM_INVALID");
      continue;
    }
    const id = item.criterion_id;
    if (!CRITERION_IDS.has(id)) {
      reasons.push("CHECKLIST_ITEM_UNKNOWN");
      continue;
    }
    if (seen.has(id)) {
      reasons.push("CHECKLIST_ITEM_DUPLICATE_" + id);
      continue;
    }
    seen.add(id);
    if (item.passed !== true) reasons.push("CHECKLIST_ITEM_FAILED_" + id);
    if (!isNonEmpty(item.evidence_ref)) reasons.push("CHECKLIST_ITEM_EVIDENCE_MISSING_" + id);
  }

  for (const criterion of CHANNEL_GATE_CRITERIA) {
    if (!seen.has(criterion.id)) reasons.push("CHECKLIST_ITEM_MISSING_" + criterion.id);
  }
  return [...new Set(reasons)];
}

/**
 * The single fail-closed execution boundary for channel scheduling, publishing,
 * and monetization requests. The caller must supply a tenant/project/employee
 * scope; downstream persistence and provider calls receive that exact scope.
 */
export async function executeGatedChannelAction<TPayload, TResult>(
  request: GatedActionRequest<TPayload>,
  execute: ChannelActionExecutor<TPayload, TResult>
): Promise<GatedActionResult<TResult>> {
  const action = request?.action;
  const auditRef = isNonEmpty(request?.gate?.audit_ref) ? request.gate.audit_ref.trim() : "";
  const scopeReasons = validateScope(request?.scope);
  const gateReasons = validateGate(request?.gate);
  const reasons = [...new Set([...scopeReasons, ...gateReasons])];

  if (!["schedule", "publish", "monetization_request"].includes(action)) {
    reasons.push("CHANNEL_ACTION_UNSUPPORTED");
  }

  const gateStatus: GateStatus = reasons.length === 0 ? "PASS" : "HOLD";
  if (scopeReasons.length > 0) {
    return { action, gate_status: "HOLD", executed: false, audit_ref: auditRef, reason_codes: reasons };
  }

  const scope = Object.freeze({
    tenant_id: request.scope.tenant_id.trim(),
    project_id: request.scope.project_id.trim(),
    employee_agent_id: request.scope.employee_agent_id.trim()
  });
  const event: ChannelGateAuditEvent = {
    event_type: "channel_gate_decision",
    action,
    scope,
    gate_status: gateStatus,
    audit_ref: auditRef,
    reason_codes: reasons,
    reviewed_by: isNonEmpty(request.gate?.reviewed_by) ? request.gate.reviewed_by.trim() : "",
    four_eyes_reviewer_id: isNonEmpty(request.gate?.four_eyes_reviewer_id) ? request.gate.four_eyes_reviewer_id.trim() : "",
    created_at: new Date().toISOString()
  };

  try {
    await request.writeAudit(event);
  } catch {
    return {
      action,
      gate_status: "HOLD",
      executed: false,
      audit_ref: auditRef,
      reason_codes: [...reasons, "GATE_AUDIT_WRITE_FAILED"]
    };
  }

  if (gateStatus !== "PASS") {
    return { action, gate_status: "HOLD", executed: false, audit_ref: auditRef, reason_codes: reasons };
  }

  const result = await execute({
    action,
    scope,
    payload: request.payload,
    gate: request.gate,
    audit_ref: auditRef
  });
  return { action, gate_status: "PASS", executed: true, audit_ref: auditRef, reason_codes: [], result };
}

export interface ChannelActionExecutors<TPayload, TResult> {
  schedule: ChannelActionExecutor<TPayload, TResult>;
  publish: ChannelActionExecutor<TPayload, TResult>;
  monetization_request: ChannelActionExecutor<TPayload, TResult>;
}

/** Route adapters for the three protected channel action paths. */
export function createGatedChannelActionHandlers<TPayload, TResult>(
  executors: ChannelActionExecutors<TPayload, TResult>
) {
  return {
    schedule: (request: Omit<GatedActionRequest<TPayload>, "action">) =>
      executeGatedChannelAction({ ...request, action: "schedule" }, executors.schedule),
    publish: (request: Omit<GatedActionRequest<TPayload>, "action">) =>
      executeGatedChannelAction({ ...request, action: "publish" }, executors.publish),
    monetization_request: (request: Omit<GatedActionRequest<TPayload>, "action">) =>
      executeGatedChannelAction({ ...request, action: "monetization_request" }, executors.monetization_request)
  };
}
