import {
  executeGatedChannelAction,
  type ChannelActionExecutor,
  type ChannelGateAuditEvent,
  type ChannelReviewerPrincipal,
  type ChannelTripleScope,
  type GatedActionRequest
} from "./passHoldGate";

interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta?: { changes?: number } }>;
}
interface D1DatabaseLike {
  prepare(sql: string): D1StatementLike;
}

/**
 * These principals must be constructed from the server's verified owner-session
 * middleware. Never deserialize reviewer principals from a browser request body.
 */
export function createD1ChannelGateSecurity(db: D1DatabaseLike) {
  const verifyReviewer = async (
    reviewer: ChannelReviewerPrincipal,
    scope: Readonly<ChannelTripleScope>
  ): Promise<boolean> => {
    if (!reviewer.user_id || !reviewer.tenant_id || !reviewer.auth_session_id ||
        reviewer.tenant_id !== scope.tenant_id) return false;
    const row = await db.prepare(
      "SELECT s.id AS auth_session_id FROM auth_sessions s " +
      "JOIN users u ON u.id=s.user_id " +
      "JOIN tenant_memberships m ON m.user_id=u.id AND m.tenant_id=s.tenant_id " +
      "JOIN projects p ON p.id=? AND p.tenant_id=s.tenant_id " +
      "JOIN agents a ON a.id=? AND a.tenant_id=s.tenant_id " +
      "WHERE s.id=? AND s.user_id=? AND s.tenant_id=? " +
      "AND s.issuer='oq-owner-auth' AND s.audience='oq-owner-apps' " +
      "AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='active' " +
      "AND m.role IN ('owner','admin') LIMIT 1"
    ).bind(
      scope.project_id, scope.employee_agent_id, reviewer.auth_session_id,
      reviewer.user_id, scope.tenant_id, new Date().toISOString()
    ).first<{ auth_session_id: string }>();
    return row?.auth_session_id === reviewer.auth_session_id;
  };

  const writeAudit = async (event: ChannelGateAuditEvent): Promise<void> => {
    const result = await db.prepare(
      "INSERT INTO channel_gate_review_audit " +
      "(id,audit_ref,tenant_id,project_id,employee_agent_id,action,gate_status,primary_reviewer_user_id,primary_reviewer_session_id,secondary_reviewer_user_id,secondary_reviewer_session_id,reason_codes_json,created_at) " +
      "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)"
    ).bind(
      crypto.randomUUID(), event.audit_ref, event.scope.tenant_id, event.scope.project_id,
      event.scope.employee_agent_id, event.action, event.gate_status, event.reviewed_by,
      event.primary_reviewer_session_id, event.four_eyes_reviewer_id,
      event.secondary_reviewer_session_id, JSON.stringify(event.reason_codes), event.created_at
    ).run();
    if (result.meta?.changes !== 1) throw new Error("CHANNEL_GATE_AUDIT_NOT_DURABLE");
  };

  return Object.freeze({ verifyReviewer, writeAudit });
}

/**
 * Preferred server entry point: it wires authoritative D1 session verification
 * and durable audit persistence itself. The caller must derive reviewers from
 * two separately validated owner-session principals, not client JSON.
 */
export async function executeServerGatedChannelAction<TPayload, TResult>(
  db: D1DatabaseLike,
  request: Omit<GatedActionRequest<TPayload>, "verifyReviewer" | "writeAudit">,
  execute: ChannelActionExecutor<TPayload, TResult>
) {
  const security = createD1ChannelGateSecurity(db);
  return executeGatedChannelAction({ ...request, ...security }, execute);
}
