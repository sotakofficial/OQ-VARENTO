import { assertFreshOwnerStepUp, P0PolicyError, type AuthenticatedPrincipal, type P0Env } from "../middleware/policy-and-auth";

export async function handleOwnerKillSwitch(request: Request, env: P0Env, principal: AuthenticatedPrincipal): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/v1/owner/kill-switch") return null;
  if (request.method === "GET") {
    const row = await env.DB.prepare("SELECT active,reason,activated_at,updated_at FROM global_kill_state WHERE id=1").first<{
      active: number; reason: string; activated_at: string | null; updated_at: string;
    }>();
    if (!env.GLOBAL_STATE) throw new P0PolicyError("global_kill_kv_unconfigured", "The global kill-switch KV binding is required to report authoritative state.", 503);
    const kvActive = await env.GLOBAL_STATE.get("global_kill_switch") === "1";
    const tenantControl = await env.DB.prepare("SELECT kill_switch_enabled FROM agent_runtime_controls WHERE tenant_id=?").bind(principal.tenant_id).first<{ kill_switch_enabled: number }>();
    return Response.json({ active: Number(row?.active) === 1 || kvActive, tenantAgentActive: Number(tenantControl?.kill_switch_enabled || 0) === 1, scope: "platform_and_tenant_agent", reason: row?.reason || (kvActive ? "kv_global_kill_switch" : "unknown"), activatedAt: row?.activated_at || null, updatedAt: row?.updated_at || null });
  }
  if (request.method !== "POST") return Response.json({ error: "method_not_allowed" }, { status: 405 });
  await assertFreshOwnerStepUp(env, principal);
  let body: { active?: unknown; reason?: unknown; confirmation?: unknown; scope?: unknown };
  try { body = await request.json() as typeof body; }
  catch { return Response.json({ error: "invalid_json" }, { status: 400 }); }
  if (typeof body.active !== "boolean") return Response.json({ error: "active_boolean_required" }, { status: 400 });
  const scope = body.scope === undefined ? "platform" : String(body.scope);
  if (scope === "project") return Response.json({ error: "project_kill_switch_requires_project_runtime_schema" }, { status: 409 });
  if (scope !== "platform" && scope !== "agent") return Response.json({ error: "kill_switch_scope_invalid" }, { status: 400 });
  if (scope === "agent") {
    if (!body.active && body.confirmation !== "RELEASE TENANT AGENT KILL SWITCH") return Response.json({ error: "explicit_release_confirmation_required" }, { status: 400 });
    const now = new Date().toISOString();
    const reason = String(body.reason || (body.active ? "owner_tenant_agent_stop" : "owner_tenant_agent_release")).trim().slice(0, 500);
    if (!reason) return Response.json({ error: "reason_required" }, { status: 400 });
    const control = await env.DB.prepare("SELECT tenant_id FROM agent_runtime_controls WHERE tenant_id=?").bind(principal.tenant_id).first<{ tenant_id: string }>();
    if (!control) return Response.json({ error: "tenant_agent_runtime_control_missing" }, { status: 409 });
    const auditId = crypto.randomUUID();
    const results = await env.DB.batch([
      env.DB.prepare("UPDATE agent_runtime_controls SET kill_switch_enabled=?,updated_by=?,updated_at=? WHERE tenant_id=?")
        .bind(body.active ? 1 : 0, principal.id, now, principal.tenant_id),
      env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,?,?,?,?)")
        .bind(auditId, principal.tenant_id, principal.id, body.active ? "tenant_agent_kill_switch_activated" : "tenant_agent_kill_switch_released", "tenant_agent_runtime", principal.tenant_id, JSON.stringify({ scope, reason, active: body.active, request_id: request.headers.get("CF-Ray") })),
    ]);
    if (Number(results[0]?.meta?.changes || 0) !== 1) return Response.json({ error: "tenant_agent_runtime_control_missing" }, { status: 409 });
    return Response.json({ ok: true, active: body.active, scope, tenantId: principal.tenant_id, auditId });
  }
  const now = new Date().toISOString();
  const reason = String(body.reason || (body.active ? "owner_emergency_stop" : "owner_authorized_release")).trim().slice(0, 500);
  if (!reason) return Response.json({ error: "reason_required" }, { status: 400 });
  if (!body.active && body.confirmation !== "RELEASE GLOBAL KILL SWITCH") {
    return Response.json({ error: "explicit_release_confirmation_required" }, { status: 400 });
  }
  if (!env.GLOBAL_STATE) throw new P0PolicyError("global_kill_kv_unconfigured", "The global kill-switch KV binding is required; activation and release fail closed without it.", 503);
  if (body.active) {
    // D1 atomically closes job claims and cancels queues; KV is then synchronized.
    try {
      await env.DB.batch([
      env.DB.prepare("UPDATE global_kill_state SET active=1,reason=?,activated_by=?,activated_at=?,released_by=NULL,released_at=NULL,updated_at=? WHERE id=1").bind(reason, principal.id, now, now),
      env.DB.prepare("UPDATE agent_runtime_controls SET kill_switch_enabled=1,billing_kill_lock_enabled=1,billing_lock_reason='global_kill_switch',updated_by=?,updated_at=? WHERE tenant_id=?").bind(principal.id, now, principal.tenant_id),
      env.DB.prepare("UPDATE agent_jobs SET status='cancelled',worker_id=NULL,lease_expires_at=NULL,next_attempt_at=NULL,last_error_code='global_kill_switch',updated_at=? WHERE status IN ('queued','scheduled','running') AND EXISTS (SELECT 1 FROM tasks t WHERE t.id=agent_jobs.task_id AND t.tenant_id=agent_jobs.tenant_id) AND (agent_jobs.created_by IS NULL OR EXISTS (SELECT 1 FROM tenant_memberships tm WHERE tm.tenant_id=agent_jobs.tenant_id AND tm.user_id=agent_jobs.created_by))").bind(now),
      env.DB.prepare("UPDATE agent_runs SET status='cancelled',error_code='global_kill_switch',finished_at=? WHERE status IN ('queued','running') AND EXISTS (SELECT 1 FROM agents a WHERE a.id=agent_runs.agent_id AND a.tenant_id=agent_runs.tenant_id) AND (agent_runs.task_id IS NULL OR EXISTS (SELECT 1 FROM tasks t WHERE t.id=agent_runs.task_id AND t.tenant_id=agent_runs.tenant_id))").bind(now),
      env.DB.prepare("UPDATE tasks SET status='cancelled',updated_at=? WHERE status IN ('queued','running','blocked') AND (tasks.project_id IS NULL OR EXISTS (SELECT 1 FROM projects p WHERE p.id=tasks.project_id AND p.tenant_id=tasks.tenant_id)) AND (tasks.agent_id IS NULL OR EXISTS (SELECT 1 FROM agents a WHERE a.id=tasks.agent_id AND a.tenant_id=tasks.tenant_id))").bind(now),
      env.DB.prepare("UPDATE manager_assignments SET status='cancelled',updated_at=? WHERE status IN ('queued','blocked','running') AND EXISTS (SELECT 1 FROM ai_managers m WHERE m.id=manager_assignments.manager_id AND m.tenant_id=manager_assignments.tenant_id) AND EXISTS (SELECT 1 FROM projects p WHERE p.id=manager_assignments.project_id AND p.tenant_id=manager_assignments.tenant_id) AND (manager_assignments.employee_agent_id IS NULL OR EXISTS (SELECT 1 FROM agents a WHERE a.id=manager_assignments.employee_agent_id AND a.tenant_id=manager_assignments.tenant_id)) AND (manager_assignments.task_id IS NULL OR EXISTS (SELECT 1 FROM tasks t WHERE t.id=manager_assignments.task_id AND t.tenant_id=manager_assignments.tenant_id AND t.project_id=manager_assignments.project_id)) AND EXISTS (SELECT 1 FROM manager_project_access access WHERE access.manager_id=manager_assignments.manager_id AND access.project_id=manager_assignments.project_id AND access.tenant_id=manager_assignments.tenant_id AND access.revoked_at IS NULL AND access.access_level IN ('work','manage'))").bind(now),
      env.DB.prepare("UPDATE browser_tasks SET task_state='cancelled',completed_at=? WHERE task_state IN ('queued','running','approval_required') AND (browser_tasks.project_id IS NULL OR EXISTS (SELECT 1 FROM projects p WHERE p.id=browser_tasks.project_id AND p.tenant_id=browser_tasks.tenant_id)) AND (browser_tasks.requested_by IS NULL OR EXISTS (SELECT 1 FROM tenant_memberships tm WHERE tm.tenant_id=browser_tasks.tenant_id AND tm.user_id=browser_tasks.requested_by))").bind(now),
      env.DB.prepare("UPDATE scheduled_posts SET post_state='cancelled' WHERE post_state IN ('approved','scheduled','publishing') AND EXISTS (SELECT 1 FROM social_channels sc WHERE sc.id=scheduled_posts.social_channel_id AND sc.tenant_id=scheduled_posts.tenant_id) AND (scheduled_posts.video_project_id IS NULL OR EXISTS (SELECT 1 FROM video_projects vp WHERE vp.id=scheduled_posts.video_project_id AND vp.tenant_id=scheduled_posts.tenant_id)) AND (scheduled_posts.approval_id IS NULL OR EXISTS (SELECT 1 FROM approvals a WHERE a.id=scheduled_posts.approval_id AND a.tenant_id=scheduled_posts.tenant_id))"),
      env.DB.prepare("UPDATE seo_indexing_jobs SET job_state='approval_required',result_json=json_set(result_json,'$.global_kill_switch',1) WHERE job_state IN ('queued','running')"),
      env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,'global_kill_switch_activated','system','global',?)").bind(crypto.randomUUID(), principal.tenant_id, principal.id, JSON.stringify({ request_id: request.headers.get("CF-Ray"), reason, queue_action: "cancelled_queued_work_froze_external_indexing", billing_kill_lock: true })),
      ]);
    } catch (error) {
      await env.GLOBAL_STATE.put("global_kill_switch", "1");
      throw error;
    }
    await env.GLOBAL_STATE.put("global_kill_switch", "1");
    return Response.json({ ok: true, active: true, reason, queues: "cancelled_or_frozen", dispatchBlocked: true, billingKillLock: true });
  }
  const current = await env.DB.prepare("SELECT active FROM global_kill_state WHERE id=1").first<{ active: number }>();
  const kvActive = await env.GLOBAL_STATE.get("global_kill_switch") === "1";
  if (Number(current?.active) !== 1 && !kvActive) return Response.json({ ok: true, active: false, unchanged: true });
  await env.DB.batch([
    env.DB.prepare("UPDATE global_kill_state SET active=0,reason=?,released_by=?,released_at=?,updated_at=? WHERE id=1").bind(reason, principal.id, now, now),
    env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,'global_kill_switch_released','system','global',?)").bind(crypto.randomUUID(), principal.tenant_id, principal.id, JSON.stringify({ request_id: request.headers.get("CF-Ray"), reason, note: "Tenant runtime kill switches remain enabled; cancelled work is not automatically resumed." })),
  ]);
  await env.GLOBAL_STATE.delete("global_kill_switch");
  return Response.json({ ok: true, active: false, queues: "remain_cancelled", automaticResume: false, billingKillLock: true });
}
