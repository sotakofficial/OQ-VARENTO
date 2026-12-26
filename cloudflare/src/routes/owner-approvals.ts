import { assertFreshOwnerStepUp, P0PolicyError, type AuthenticatedPrincipal, type P0Env } from "../middleware/policy-and-auth";
import { assertProjectEmployeeMembership } from "../db/isolation-guards";

type SignedApprovalRow = {
  id: string;
  approval_id: string;
  project_id: string;
  employee_agent_id: string;
  repository_owner: string;
  repository_name: string;
  branch_name: string;
  commit_sha: string;
  expires_at: string;
  signature_b64: string;
  signing_key_version: string;
  repo_url?: string;
  nonce: string;
  used_at: string | null;
  consumed_at: string | null;
  payload_sha256: string;
};
const enc = new TextEncoder();
const base64 = (value: string): Uint8Array => {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};
const sha256Hex = async (value: string): Promise<string> => {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(value)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
};
const canonicalPayload = (value: { project_id: string; repo_url: string; branch: string; commit_sha: string; expires_at: string; nonce: string }): string =>
  JSON.stringify({
    project_id: value.project_id,
    repo_url: value.repo_url,
    branch: value.branch,
    commit_sha: value.commit_sha,
    expires_at: value.expires_at,
    nonce: value.nonce,
  });

async function auditApprovalAttempt(env: P0Env, principal: AuthenticatedPrincipal, request: Request, approvalId: string | null, eventType: string, details: Record<string, unknown>): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,?,?,?,?)"
  ).bind(crypto.randomUUID(), principal.tenant_id, principal.id, eventType, "approval", approvalId, JSON.stringify({
    request_id: request.headers.get("CF-Ray"), ...details,
  })).run();
}

async function verifySignedApproval(env: P0Env, row: SignedApprovalRow, payload: string): Promise<boolean> {
  const secret = env.APPROVAL_HMAC_SECRET;
  if (!secret || secret.length < 32 || !env.APPROVAL_HMAC_KEY_VERSION || row.signing_key_version !== env.APPROVAL_HMAC_KEY_VERSION) {
    throw new P0PolicyError("approval_signing_key_unavailable", "The server approval-signing key is not configured.", 503);
  }
  if (row.signature_b64.length < 40 || row.signature_b64.length > 512) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  let signature: Uint8Array;
  try { signature = base64(row.signature_b64); } catch { return false; }
  if (signature.length !== 32) return false;
  const digest = await sha256Hex(payload);
  if (digest !== row.payload_sha256.toLowerCase()) return false;
  return crypto.subtle.verify("HMAC", key, signature, enc.encode(payload));
}

export async function handleOwnerApprovalDecision(request: Request, env: P0Env, principal: AuthenticatedPrincipal): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/v1/owner/approvals/decision") return null;
  if (request.method !== "POST") return Response.json({ error: "method_not_allowed" }, { status: 405 });
  await assertFreshOwnerStepUp(env, principal);
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return Response.json({ error: "invalid_json" }, { status: 400 }); }
  const approvalId = String(body.approvalId || "");
  const decision = String(body.decision || "").toLowerCase();
  const projectId = String(body.projectId || "");
  const repoUrl = String(body.repoUrl || "");
  const branch = String(body.branch || "");
  const commitSha = String(body.commitSha || "").toLowerCase();
  const nonce = String(body.nonce || "");
  const note = String(body.note || "");
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(approvalId) || !["approved", "rejected"].includes(decision)
      || !/^[A-Za-z0-9_-]{1,128}$/.test(projectId) || !/^https:\/\/github\.com\/[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(repoUrl)
      || !/^[A-Za-z0-9._/-]{1,255}$/.test(branch) || !/^[a-f0-9]{40}$/.test(commitSha)
      || !/^[A-Za-z0-9_-]{32,128}$/.test(nonce) || note.length > 500) {
    return Response.json({ error: "invalid_signed_approval_decision" }, { status: 400 });
  }
  const row = await env.DB.prepare(
    "SELECT id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,repo_url,branch_name,commit_sha,expires_at,signature_b64,signing_key_version,nonce,used_at,consumed_at,payload_sha256 FROM repository_signed_approvals WHERE tenant_id=? AND approval_id=? AND project_id=? LIMIT 1"
  ).bind(principal.tenant_id, approvalId, projectId).first<SignedApprovalRow>();
  if (!row) {
    await auditApprovalAttempt(env, principal, request, approvalId, "owner_approval_decision_denied", { decision, reason: "signed_approval_not_found", project_id: projectId });
    return Response.json({ error: "signed_approval_not_found" }, { status: 404 });
  }
  if (row.used_at || row.consumed_at) {
    await auditApprovalAttempt(env, principal, request, approvalId, "owner_approval_decision_denied", { decision, reason: "signed_approval_replayed", signed_approval_id: row.id });
    return Response.json({ error: "signed_approval_replayed" }, { status: 409 });
  }
  const expiry = Date.parse(row.expires_at);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) {
    await auditApprovalAttempt(env, principal, request, approvalId, "owner_approval_decision_denied", { decision, reason: "signed_approval_expired", signed_approval_id: row.id, expires_at: row.expires_at });
    return Response.json({ error: "signed_approval_expired" }, { status: 410 });
  }
  const expectedRepoUrl = row.repo_url || ("https://github.com/" + row.repository_owner + "/" + row.repository_name);
  if (row.project_id !== projectId || expectedRepoUrl !== repoUrl || branch !== row.branch_name || row.commit_sha.toLowerCase() !== commitSha || row.nonce !== nonce) {
    await auditApprovalAttempt(env, principal, request, approvalId, "owner_approval_decision_denied", { decision, reason: "signed_approval_binding_changed", project_id: projectId, repo_url: repoUrl, branch, commit_sha: commitSha });
    return Response.json({ error: "signed_approval_binding_changed" }, { status: 409 });
  }
  const payload = canonicalPayload({ project_id: projectId, repo_url: expectedRepoUrl, branch, commit_sha: commitSha, expires_at: row.expires_at, nonce: row.nonce });
  if (!(await verifySignedApproval(env, row, payload))) {
    await auditApprovalAttempt(env, principal, request, approvalId, "owner_approval_decision_denied", { decision, reason: "signed_approval_signature_invalid", signed_approval_id: row.id, commit_sha: commitSha });
    return Response.json({ error: "signed_approval_signature_invalid" }, { status: 401 });
  }
  await assertProjectEmployeeMembership(env.DB, { tenant_id: principal.tenant_id, project_id: row.project_id, employee_id: row.employee_agent_id });

  const now = new Date().toISOString();
  const consume = await env.DB.prepare(
    "UPDATE repository_signed_approvals SET used_at=?,consumed_at=? WHERE id=? AND tenant_id=? AND approval_id=? AND project_id=? AND repo_url=? AND branch_name=? AND commit_sha=? AND nonce=? AND signature_b64=? AND payload_sha256=? AND used_at IS NULL AND consumed_at IS NULL AND expires_at>?"
  ).bind(now, now, row.id, principal.tenant_id, approvalId, projectId, expectedRepoUrl, branch, commitSha, nonce, row.signature_b64, row.payload_sha256, now).run();
  if (consume.meta?.changes !== 1) {
    await auditApprovalAttempt(env, principal, request, approvalId, "owner_approval_decision_denied", { decision, reason: "signed_approval_replayed_or_expired", signed_approval_id: row.id, commit_sha: commitSha });
    return Response.json({ error: "signed_approval_replayed_or_expired" }, { status: 409 });
  }

  const update = await env.DB.prepare(
    "UPDATE approvals SET status=?,decided_by=?,decision_note=?,decided_at=?,consumed_at=? WHERE id=? AND tenant_id=? AND status='pending' AND consumed_at IS NULL"
  ).bind(decision, principal.id, note || null, now, now, approvalId, principal.tenant_id).run();
  if (update.meta?.changes !== 1) {
    await auditApprovalAttempt(env, principal, request, approvalId, "owner_approval_rejected_after_signature_consumption", { reason: "approval_not_pending", signed_approval_id: row.id, commit_sha: commitSha });
    return Response.json({ error: "approval_not_pending" }, { status: 409 });
  }
  await env.DB.prepare(
    "INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json) VALUES(?,?,?,?,?,?,?)"
  ).bind(crypto.randomUUID(), principal.tenant_id, principal.id, "owner_approval_" + decision, "approval", approvalId, JSON.stringify({ request_id: request.headers.get("CF-Ray"),
    project_id: projectId, repo_url: repoUrl, branch, commit_sha: commitSha, expires_at: row.expires_at,
    signed_approval_id: row.id, signing_key_version: row.signing_key_version, decision, note: note || null,
  })).run();
  return Response.json({ ok: true, approvalId, decision, commitSha, consumed: true, execution: "not_dispatched" }, { status: 200 });
}
