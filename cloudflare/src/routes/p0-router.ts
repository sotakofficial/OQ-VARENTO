import {
  assertFreshOwnerStepUp,
  beginTotpEnrollment,
  confirmTotpEnrollment,
  createWebAuthnChallenge,
  enforceCentralPolicy,
  P0PolicyError,
  verifyJwtSession,
  verifyOwnerStepUp,
  type AuthenticatedPrincipal,
  type P0Env,
} from "../middleware/policy-and-auth";
import { handleOwnerApprovalDecision } from "./owner-approvals";
import { handleOwnerKillSwitch } from "./owner-kill-switch";

const USER_PREFIX = "/api/v1/user/";
const OWNER_PREFIX = "/api/v1/owner/";
const safeJson = (body: unknown, status = 200): Response => Response.json(body, {
  status,
  headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY" },
});
const validId = (value: string): boolean => /^[A-Za-z0-9_-]{1,128}$/.test(value);

async function handleUserRoutes(request: Request, env: P0Env, principal: AuthenticatedPrincipal): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname === "/api/v1/user/conversations") {
    if (request.method === "GET") {
      const selectedId = String(url.searchParams.get("id") || "");
      if (selectedId) {
        const conversation = await env.DB.prepare("SELECT id,title,status,created_at,updated_at FROM conversations WHERE id=? AND tenant_id=? AND user_id=? AND status='active' LIMIT 1")
          .bind(selectedId, principal.tenant_id, principal.id).first();
        if (!conversation) return safeJson({ error: "conversation_not_found" }, 404);
        return safeJson({ conversation });
      }
      const rows = await env.DB.prepare("SELECT id,title,status,created_at,updated_at FROM conversations WHERE tenant_id=? AND user_id=? AND status='active' ORDER BY updated_at DESC LIMIT 50")
        .bind(principal.tenant_id, principal.id).all();
      return safeJson({ conversations: rows.results || [] });
    }
    if (request.method === "POST") {
      let body: { title?: unknown };
      try { body = await request.json() as typeof body; } catch { return safeJson({ error: "invalid_json" }, 400); }
      const title = String(body.title || "محادثة جديدة").trim();
      if (title.length < 1 || title.length > 160) return safeJson({ error: "conversation_title_invalid" }, 400);
      const id = crypto.randomUUID(), now = new Date().toISOString();
      await env.DB.prepare("INSERT INTO conversations(id,tenant_id,user_id,title,status,created_at,updated_at) VALUES(?,?,?,?,'active',?,?)")
        .bind(id, principal.tenant_id, principal.id, title, now, now).run();
      return safeJson({ id, title, status: "active", created_at: now }, 201);
    }
    return safeJson({ error: "method_not_allowed" }, 405);
  }
  const messageMatch = url.pathname.match(/^\/api\/v1\/user\/conversations\/([A-Za-z0-9_-]{1,128})\/messages$/);
  if (messageMatch) {
    const conversationId = messageMatch[1]!;
    const owned = await env.DB.prepare("SELECT id FROM conversations WHERE id=? AND tenant_id=? AND user_id=? AND status='active' LIMIT 1")
      .bind(conversationId, principal.tenant_id, principal.id).first<{ id: string }>();
    if (!owned) return safeJson({ error: "conversation_not_found" }, 404);
    if (request.method === "GET") {
      const messages = await env.DB.prepare("SELECT id,role,content_text,modality,created_at FROM conversation_messages WHERE conversation_id=? ORDER BY created_at ASC,rowid ASC LIMIT 200")
        .bind(conversationId).all();
      return safeJson({ conversationId, messages: messages.results || [] });
    }
    if (request.method === "POST") {
      let body: { content?: unknown; modality?: unknown };
      try { body = await request.json() as typeof body; } catch { return safeJson({ error: "invalid_json" }, 400); }
      const content = String(body.content || "").trim();
      const modality = String(body.modality || "text");
      if (!content || content.length > 16000 || !["text"].includes(modality)) return safeJson({ error: "message_payload_invalid" }, 400);
      const id = crypto.randomUUID(), now = new Date().toISOString();
      await env.DB.batch([
        env.DB.prepare("INSERT INTO conversation_messages(id,conversation_id,role,content_text,modality,created_at) VALUES(?,?,'user',?,'text',?)").bind(id, conversationId, content, now),
        env.DB.prepare("UPDATE conversations SET updated_at=? WHERE id=? AND tenant_id=? AND user_id=?").bind(now, conversationId, principal.tenant_id, principal.id),
      ]);
      return safeJson({ accepted: true, id, conversationId, message: { id, role: "user", content, modality: "text", created_at: now } }, 201);
    }
    return safeJson({ error: "method_not_allowed" }, 405);
  }
  if (url.pathname === "/api/v1/user/channels/audit") {
    if (request.method !== "GET") return safeJson({ error: "method_not_allowed" }, 405);
    const channelId = String(url.searchParams.get("channelId") || "");
    if (channelId && !validId(channelId)) return safeJson({ error: "channel_id_invalid" }, 400);
    if (channelId) {
      const channel = await env.DB.prepare("SELECT c.id,c.platform_key,c.channel_name,c.channel_state FROM social_channels c JOIN tenant_tool_connections tc ON tc.id=c.connection_id AND tc.tenant_id=c.tenant_id WHERE c.id=? AND c.tenant_id=? AND tc.owner_user_id=? LIMIT 1")
        .bind(channelId, principal.tenant_id, principal.id).first();
      if (!channel) return safeJson({ error: "channel_not_found" }, 404);
      const audits = await env.DB.prepare("SELECT a.id,a.social_channel_id,a.audit_kind,a.findings_json,a.metrics_json,a.created_at FROM channel_audits a JOIN social_channels c ON c.id=a.social_channel_id AND c.tenant_id=a.tenant_id JOIN tenant_tool_connections tc ON tc.id=c.connection_id AND tc.tenant_id=c.tenant_id WHERE a.tenant_id=? AND a.social_channel_id=? AND tc.owner_user_id=? ORDER BY a.created_at DESC LIMIT 50")
        .bind(principal.tenant_id, channelId, principal.id).all();
      return safeJson({ channel, audits: audits.results || [] });
    }
    const audits = await env.DB.prepare("SELECT a.id,a.social_channel_id,a.audit_kind,a.findings_json,a.metrics_json,a.created_at,c.platform_key,c.channel_name FROM channel_audits a JOIN social_channels c ON c.id=a.social_channel_id AND c.tenant_id=a.tenant_id JOIN tenant_tool_connections tc ON tc.id=c.connection_id AND tc.tenant_id=c.tenant_id WHERE a.tenant_id=? AND tc.owner_user_id=? ORDER BY a.created_at DESC LIMIT 50")
      .bind(principal.tenant_id, principal.id).all();
    return safeJson({ audits: audits.results || [] });
  }
  return null;
}

async function handleOwnerRoutes(request: Request, env: P0Env, principal: AuthenticatedPrincipal): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname === "/api/v1/owner/approvals") {
    if (request.method !== "GET") return safeJson({ error: "method_not_allowed" }, 405);
    const rows = await env.DB.prepare("SELECT id,action_type,resource_type,resource_id,status,created_at,decided_at FROM approvals WHERE tenant_id=? ORDER BY created_at DESC LIMIT 100")
      .bind(principal.tenant_id).all();
    return safeJson({ approvals: rows.results || [] });
  }
  if (url.pathname === "/api/v1/owner/control-plane/overview") {
    if (request.method !== "GET") return safeJson({ error: "method_not_allowed" }, 405);
    const [approvals, events, runs, assignments] = await Promise.all([
      env.DB.prepare("SELECT id,action_type,resource_type,resource_id,status,created_at,decided_at FROM approvals WHERE tenant_id=? ORDER BY created_at DESC LIMIT 100")
        .bind(principal.tenant_id).all(),
      env.DB.prepare("SELECT e.id,e.event_type,e.resource_type,e.resource_id,e.created_at,t.project_id,p.name AS project_name,t.agent_id AS employee_agent_id,a.name AS employee_name FROM audit_events e LEFT JOIN tasks t ON e.resource_type='task' AND e.resource_id=t.id AND e.tenant_id=t.tenant_id LEFT JOIN projects p ON p.id=t.project_id AND p.tenant_id=t.tenant_id LEFT JOIN agents a ON a.id=t.agent_id AND a.tenant_id=t.tenant_id WHERE e.tenant_id=? AND (t.id IS NULL OR (t.project_id IS NOT NULL AND p.id IS NOT NULL AND t.agent_id IS NOT NULL AND a.id IS NOT NULL)) ORDER BY e.created_at DESC LIMIT 50")
        .bind(principal.tenant_id).all(),
      env.DB.prepare("SELECT r.id,r.agent_id AS employee_agent_id,r.task_id,t.project_id,p.name AS project_name,a.name AS employee_name,r.status,r.started_at,r.finished_at FROM agent_runs r JOIN tasks t ON t.id=r.task_id AND t.tenant_id=r.tenant_id JOIN projects p ON p.id=t.project_id AND p.tenant_id=t.tenant_id JOIN agents a ON a.id=r.agent_id AND a.tenant_id=r.tenant_id WHERE r.tenant_id=? AND t.agent_id=r.agent_id AND t.project_id IS NOT NULL ORDER BY r.started_at DESC LIMIT 50")
        .bind(principal.tenant_id).all(),
      env.DB.prepare("SELECT ma.id,ma.project_id,ma.employee_agent_id,ma.status,ma.updated_at,p.name AS project_name,a.name AS employee_name FROM manager_assignments ma JOIN projects p ON p.id=ma.project_id AND p.tenant_id=ma.tenant_id JOIN agents a ON a.id=ma.employee_agent_id AND a.tenant_id=ma.tenant_id WHERE ma.tenant_id=? AND ma.employee_agent_id IS NOT NULL ORDER BY ma.updated_at DESC LIMIT 50")
        .bind(principal.tenant_id).all(),
    ]);
    return safeJson({
      sourceState: "connected",
      generatedAt: new Date().toISOString(),
      approvals: approvals.results || [],
      events: (events.results || []).map((event) => ({
        id: event.id, event_type: event.event_type, resource_type: event.resource_type,
        resource_id: event.resource_id, created_at: event.created_at,
        ...(event.project_id && event.employee_agent_id ? {
          project_id: event.project_id, project_name: event.project_name,
          employee_agent_id: event.employee_agent_id, employee_name: event.employee_name, scope_verified: true
        } : {})
      })),
      runs: (runs.results || []).map((run) => ({
        id: run.id, employee_agent_id: run.employee_agent_id, project_id: run.project_id,
        employee_name: run.employee_name, project_name: run.project_name, status: run.status,
        started_at: run.started_at, finished_at: run.finished_at, scope_verified: true
      })),
      assignments: (assignments.results || []).map((assignment) => ({
        id: assignment.id, project_id: assignment.project_id, employee_agent_id: assignment.employee_agent_id,
        employee_name: assignment.employee_name, project_name: assignment.project_name,
        status: assignment.status, updated_at: assignment.updated_at, scope_verified: true
      })),
      evidenceSha256State: "not_attached",
      sideEffects: false
    });
  }
  const approval = await handleOwnerApprovalDecision(request, env, principal);
  if (approval) return approval;
  const kill = await handleOwnerKillSwitch(request, env, principal);
  if (kill) return kill;

  if (url.pathname === "/api/v1/owner/auth/mfa/totp/enroll") {
    if (request.method !== "POST") return safeJson({ error: "method_not_allowed" }, 405);
    const enrollment = await beginTotpEnrollment(env, principal);
    await env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,'owner_totp_enrollment_started','mfa_credential','totp-primary',?)")
      .bind(crypto.randomUUID(), principal.tenant_id, principal.id, JSON.stringify({ request_id: request.headers.get("CF-Ray"), method: "totp", status: "pending" })).run();
    return safeJson(enrollment, 201);
  }
  if (url.pathname === "/api/v1/owner/auth/mfa/totp/confirm") {
    if (request.method !== "POST") return safeJson({ error: "method_not_allowed" }, 405);
    let body: { code?: unknown };
    try { body = await request.json() as typeof body; } catch { return safeJson({ error: "invalid_json" }, 400); }
    const stepUpVerifiedUntil = await confirmTotpEnrollment(env, principal, String(body.code || ""));
    await env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,'owner_totp_enrollment_confirmed','mfa_credential','totp-primary',?)")
      .bind(crypto.randomUUID(), principal.tenant_id, principal.id, JSON.stringify({ request_id: request.headers.get("CF-Ray"), method: "totp", verified_until: stepUpVerifiedUntil })).run();
    return safeJson({ ok: true, stepUpVerifiedUntil });
  }
  if (url.pathname === "/api/v1/owner/auth/step-up/challenge") {
    if (request.method !== "POST") return safeJson({ error: "method_not_allowed" }, 405);
    const result = await createWebAuthnChallenge(env, principal);
    return safeJson(result, 201);
  }
  if (url.pathname === "/api/v1/owner/auth/step-up") {
    if (request.method !== "POST") return safeJson({ error: "method_not_allowed" }, 405);
    let proof: Record<string, unknown>;
    try { proof = await request.json() as Record<string, unknown>; } catch { return safeJson({ error: "invalid_json" }, 400); }
    const stepUpVerifiedUntil = await verifyOwnerStepUp(env, principal, proof);
    await env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,'owner_step_up_verified','auth_session',?,?)")
      .bind(crypto.randomUUID(), principal.tenant_id, principal.id, principal.auth_session_id, JSON.stringify({ request_id: request.headers.get("CF-Ray"), method: proof.type, verified_until: stepUpVerifiedUntil })).run();
    return safeJson({ ok: true, stepUpVerifiedUntil });
  }
  if (url.pathname === "/api/v1/owner/policies/billing-lock") {
    if (request.method === "GET") {
      const row = await env.DB.prepare("SELECT value_json FROM system_settings WHERE key='billing_policy'").first<{ value_json: string }>();
      return safeJson({ billingKillLock: true, allowPaidFallback: false, policy: row?.value_json ? JSON.parse(row.value_json) : { mode: "free-only", paid_services_allowed: false, automatic_upgrades_allowed: false } });
    }
    if (request.method !== "POST") return safeJson({ error: "method_not_allowed" }, 405);
    await assertFreshOwnerStepUp(env, principal);
    let body: { locked?: unknown; reason?: unknown };
    try { body = await request.json() as typeof body; } catch { return safeJson({ error: "invalid_json" }, 400); }
    if (body.locked !== true) throw new P0PolicyError("billing_lock_release_forbidden", "P0 policy cannot unlock billing or enable paid fallback. The free-only kill lock is mandatory.", 423);
    const policy = { mode: "free-only", paid_services_allowed: false, automatic_upgrades_allowed: false, locked_by: principal.id, reason: String(body.reason || "owner_enforced_p0").slice(0, 500) };
    await env.DB.prepare("INSERT INTO system_settings(key,value_json,updated_at) VALUES('billing_policy',?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at")
      .bind(JSON.stringify(policy), new Date().toISOString()).run();
    await env.DB.prepare("UPDATE agent_runtime_controls SET billing_kill_lock_enabled=1,billing_lock_reason='owner_enforced_p0',updated_by=?,updated_at=?")
      .bind(principal.id, new Date().toISOString()).run();
    await env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,'billing_kill_lock_enforced','policy','billing',?)")
      .bind(crypto.randomUUID(), principal.tenant_id, principal.id, JSON.stringify({ request_id: request.headers.get("CF-Ray"), ...policy })).run();
    return safeJson({ ok: true, billingKillLock: true, allowPaidFallback: false });
  }
  if (url.pathname === "/api/v1/owner/security/scan") {
    if (request.method !== "GET" && request.method !== "POST") return safeJson({ error: "method_not_allowed" }, 405);
    if (request.method === "POST") await assertFreshOwnerStepUp(env, principal);
    const [jobScope, assignmentScope, enabledUnverified, policy, userPolicy, billingPolicy, kill] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS count FROM agent_jobs j JOIN tasks t ON t.id=j.task_id WHERE j.tenant_id<>t.tenant_id").first<{ count: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS count FROM manager_assignments ma JOIN projects p ON p.id=ma.project_id WHERE ma.tenant_id<>p.tenant_id").first<{ count: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS count FROM tool_catalog WHERE enabled_globally=1 AND (verified_at IS NULL OR verification_source IS NULL OR pricing_state='unknown')").first<{ count: number }>(),
      env.DB.prepare("SELECT enabled,issuer,audience,allowed_algorithms_json FROM auth_trust_policies WHERE tenant_id=? AND session_surface='owner' LIMIT 1").bind(principal.tenant_id).first<{ enabled: number; issuer: string; audience: string; allowed_algorithms_json: string }>(),
      env.DB.prepare("SELECT enabled,issuer,audience,allowed_algorithms_json FROM auth_trust_policies WHERE tenant_id=? AND session_surface='personal' LIMIT 1").bind(principal.tenant_id).first<{ enabled: number; issuer: string; audience: string; allowed_algorithms_json: string }>(),
      env.DB.prepare("SELECT value_json FROM system_settings WHERE key='billing_policy'").first<{ value_json: string }>(),
      env.DB.prepare("SELECT active,reason,updated_at FROM global_kill_state WHERE id=1").first<{ active: number; reason: string; updated_at: string }>(),
    ]);
    let billing: { mode?: string; paid_services_allowed?: boolean; automatic_upgrades_allowed?: boolean } | null = null;
    try { billing = billingPolicy?.value_json ? JSON.parse(billingPolicy.value_json) as { mode?: string; paid_services_allowed?: boolean; automatic_upgrades_allowed?: boolean } : null; } catch { billing = null; }
    const findings = [
      { code: "AGENT_JOB_TENANT_SCOPE", severity: Number(jobScope?.count || 0) ? "critical" : "pass", count: Number(jobScope?.count || 0) },
      { code: "MANAGER_PROJECT_TENANT_SCOPE", severity: Number(assignmentScope?.count || 0) ? "critical" : "pass", count: Number(assignmentScope?.count || 0) },
      { code: "UNVERIFIED_ENABLED_PROVIDERS", severity: Number(enabledUnverified?.count || 0) ? "high" : "pass", count: Number(enabledUnverified?.count || 0) },
      { code: "OWNER_AUTH_TRUST_POLICY", severity: policy?.enabled === 1 && policy.issuer === "oq-owner-auth" && policy.audience === "oq-owner-apps" && (() => { try { const algorithms = JSON.parse(policy.allowed_algorithms_json) as string[]; return ["EdDSA","RS256","ES256"].every((algorithm) => algorithms.includes(algorithm)) && !algorithms.includes("HS256"); } catch { return false; } })() ? "pass" : "critical", enabled: Number(policy?.enabled || 0) },
      { code: "USER_AUTH_TRUST_POLICY", severity: userPolicy?.enabled === 1 && userPolicy.issuer === "oq-user-auth" && userPolicy.audience === "oq-user-apps" && (() => { try { const algorithms = JSON.parse(userPolicy.allowed_algorithms_json) as string[]; return ["EdDSA","RS256","ES256"].every((algorithm) => algorithms.includes(algorithm)) && !algorithms.includes("HS256"); } catch { return false; } })() ? "pass" : "critical", enabled: Number(userPolicy?.enabled || 0) },
      { code: "GLOBAL_KILL_SWITCH", severity: Number(kill?.active || 0) ? "warning" : "pass", active: Number(kill?.active || 0) },
      { code: "BILLING_KILL_LOCK", severity: billing?.mode === "free-only" && billing.paid_services_allowed === false && billing.automatic_upgrades_allowed === false ? "pass" : "critical", billingKillLock: true, allowPaidFallback: false },
    ];
    if (request.method === "POST") {
      await env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,'owner_security_scan_completed','security_scan','p0',?)")
        .bind(crypto.randomUUID(), principal.tenant_id, principal.id, JSON.stringify({ request_id: request.headers.get("CF-Ray"), findings })).run();
    }
    return safeJson({ generatedAt: new Date().toISOString(), status: findings.some((item) => item.severity === "critical") ? "findings_require_action" : "completed", findings });
  }
  return null;
}

export async function dispatchP0ApiRequest(request: Request, env: P0Env): Promise<Response | null> {
  const pathname = new URL(request.url).pathname;
  const isOwner = pathname.startsWith(OWNER_PREFIX);
  const isUser = pathname.startsWith(USER_PREFIX);
  if (!isOwner && !isUser) return null;
  try {
    const principal = await verifyJwtSession(request, env, isOwner ? "owner" : "user");
    await enforceCentralPolicy(env, pathname);
    if (isOwner) return await handleOwnerRoutes(request, env, principal) ?? safeJson({ error: "route_not_found" }, 404);
    return await handleUserRoutes(request, env, principal) ?? safeJson({ error: "route_not_found" }, 404);
  } catch (error) {
    if (error instanceof P0PolicyError) return safeJson({ error: error.code, message: error.message }, error.status);
    return safeJson({ error: "p0_route_failed" }, 503);
  }
}
