-- P0 runtime compatibility patch for D1 installations where migration 31 was already
-- recorded by the earlier p0_security_closure rollout. Safe to run after either
-- the repository migration 0031 or the previously deployed schema version 31.
-- employee_memories and employee_memory_events must have project_id before this file runs.
-- New installs get it from 0029; legacy 0029 installs use the guarded local/deployment preflight.

CREATE TABLE IF NOT EXISTS owner_step_up_challenges (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);
CREATE INDEX IF NOT EXISTS idx_owner_step_up_challenges_expiry
  ON owner_step_up_challenges(tenant_id,user_id,expires_at,consumed_at);

CREATE TABLE IF NOT EXISTS global_kill_state (
  id INTEGER PRIMARY KEY CHECK(id=1),
  active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
  reason TEXT NOT NULL DEFAULT 'not_activated',
  activated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  activated_at TEXT,
  released_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  released_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO global_kill_state(id,active,reason) VALUES(1,0,'not_activated');


UPDATE repository_signed_approvals
SET nonce=lower(hex(randomblob(24)))
WHERE nonce IS NULL OR length(nonce)<32;

CREATE UNIQUE INDEX IF NOT EXISTS idx_repository_signed_approvals_nonce
  ON repository_signed_approvals(tenant_id,nonce)
  WHERE nonce IS NOT NULL AND length(nonce)>=32;

CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_nonce_insert
BEFORE INSERT ON repository_signed_approvals
WHEN NEW.nonce IS NULL OR length(NEW.nonce)<32 OR length(NEW.commit_sha)<>40
  OR NEW.commit_sha GLOB '*[^0-9a-fA-F]*'
BEGIN
  SELECT RAISE(ABORT,'signed_approval_nonce_and_full_commit_required');
END;
CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_immutable_binding
BEFORE UPDATE OF project_id,repository_owner,repository_name,repo_url,branch_name,commit_sha,expires_at,signature_b64,payload_sha256,signing_key_version,nonce
ON repository_signed_approvals
WHEN OLD.used_at IS NOT NULL OR OLD.consumed_at IS NOT NULL
BEGIN
  SELECT RAISE(ABORT,'signed_approval_binding_immutable_after_consumption');
END;
CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_nonce_immutable
BEFORE UPDATE OF nonce ON repository_signed_approvals
WHEN OLD.used_at IS NOT NULL OR OLD.consumed_at IS NOT NULL
  OR NEW.nonce IS NULL OR length(NEW.nonce)<32
BEGIN
  SELECT RAISE(ABORT,'signed_approval_nonce_immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT,'audit_logs_are_append_only');
END;
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT,'audit_logs_are_append_only');
END;


-- Triple-key tenant/project/employee integrity at D1 write time.
CREATE TRIGGER IF NOT EXISTS trg_manager_assignment_scope_insert
BEFORE INSERT ON manager_assignments
WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
  OR (NEW.employee_agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id)
BEGIN
  SELECT RAISE(ABORT,'manager_assignment_scope_mismatch');
END;
CREATE TRIGGER IF NOT EXISTS trg_manager_assignment_scope_update
BEFORE UPDATE OF tenant_id,project_id,employee_agent_id ON manager_assignments
WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
  OR (NEW.employee_agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id)
BEGIN
  SELECT RAISE(ABORT,'manager_assignment_scope_mismatch');
END;

CREATE TRIGGER IF NOT EXISTS trg_employee_memory_record_scope_insert
BEFORE INSERT ON employee_memories
WHEN NEW.project_id IS NULL OR NOT EXISTS (
  SELECT 1 FROM projects p
  JOIN agents a ON a.tenant_id=p.tenant_id
  JOIN manager_assignments ma ON ma.tenant_id=p.tenant_id AND ma.project_id=p.id AND ma.employee_agent_id=a.id
  WHERE p.id=NEW.project_id AND p.tenant_id=NEW.tenant_id
    AND a.id=NEW.employee_agent_id AND ma.status!='cancelled'
)
BEGIN
  SELECT RAISE(ABORT,'employee_memory_record_triple_scope_mismatch');
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_memory_record_scope_update
BEFORE UPDATE OF tenant_id,project_id,employee_agent_id ON employee_memories
WHEN NEW.project_id IS NULL OR NOT EXISTS (
  SELECT 1 FROM projects p
  JOIN agents a ON a.tenant_id=p.tenant_id
  JOIN manager_assignments ma ON ma.tenant_id=p.tenant_id AND ma.project_id=p.id AND ma.employee_agent_id=a.id
  WHERE p.id=NEW.project_id AND p.tenant_id=NEW.tenant_id
    AND a.id=NEW.employee_agent_id AND ma.status!='cancelled'
)
BEGIN
  SELECT RAISE(ABORT,'employee_memory_record_triple_scope_mismatch');
END;

CREATE TRIGGER IF NOT EXISTS trg_employee_memory_scope_insert
BEFORE INSERT ON employee_memory_events
WHEN NEW.project_id IS NULL OR NOT EXISTS (
  SELECT 1 FROM projects p
  JOIN agents a ON a.tenant_id=p.tenant_id
  JOIN manager_assignments ma ON ma.tenant_id=p.tenant_id AND ma.project_id=p.id AND ma.employee_agent_id=a.id
  WHERE p.id=NEW.project_id AND p.tenant_id=NEW.tenant_id
    AND a.id=NEW.employee_agent_id AND ma.status!='cancelled'
)
BEGIN
  SELECT RAISE(ABORT,'employee_memory_triple_scope_mismatch');
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_memory_scope_update
BEFORE UPDATE OF tenant_id,project_id,employee_agent_id ON employee_memory_events
WHEN NEW.project_id IS NULL OR NOT EXISTS (
  SELECT 1 FROM projects p
  JOIN agents a ON a.tenant_id=p.tenant_id
  JOIN manager_assignments ma ON ma.tenant_id=p.tenant_id AND ma.project_id=p.id AND ma.employee_agent_id=a.id
  WHERE p.id=NEW.project_id AND p.tenant_id=NEW.tenant_id
    AND a.id=NEW.employee_agent_id AND ma.status!='cancelled'
)
BEGIN
  SELECT RAISE(ABORT,'employee_memory_triple_scope_mismatch');
END;

CREATE TRIGGER IF NOT EXISTS trg_employee_memory_event_link_scope_insert
BEFORE INSERT ON employee_memory_events
WHEN NEW.memory_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM employee_memories m
  WHERE m.id=NEW.memory_id AND m.tenant_id=NEW.tenant_id
    AND m.project_id=NEW.project_id AND m.employee_agent_id=NEW.employee_agent_id
)
BEGIN
  SELECT RAISE(ABORT,'employee_memory_event_link_scope_mismatch');
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_memory_event_link_scope_update
BEFORE UPDATE OF tenant_id,project_id,employee_agent_id,memory_id ON employee_memory_events
WHEN NEW.memory_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM employee_memories m
  WHERE m.id=NEW.memory_id AND m.tenant_id=NEW.tenant_id
    AND m.project_id=NEW.project_id AND m.employee_agent_id=NEW.employee_agent_id
)
BEGIN
  SELECT RAISE(ABORT,'employee_memory_event_link_scope_mismatch');
END;

CREATE TRIGGER IF NOT EXISTS trg_project_workspace_scope_insert
BEFORE INSERT ON project_workspaces
WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
BEGIN SELECT RAISE(ABORT,'project_workspace_scope_mismatch'); END;
CREATE TRIGGER IF NOT EXISTS trg_project_workspace_scope_update
BEFORE UPDATE OF tenant_id,project_id ON project_workspaces
WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
BEGIN SELECT RAISE(ABORT,'project_workspace_scope_mismatch'); END;

CREATE TRIGGER IF NOT EXISTS trg_project_environment_scope_insert
BEFORE INSERT ON project_environments
WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
BEGIN SELECT RAISE(ABORT,'project_environment_scope_mismatch'); END;
CREATE TRIGGER IF NOT EXISTS trg_project_environment_scope_update
BEFORE UPDATE OF tenant_id,project_id ON project_environments
WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
BEGIN SELECT RAISE(ABORT,'project_environment_scope_mismatch'); END;

CREATE TRIGGER IF NOT EXISTS trg_project_repository_scope_insert
BEFORE INSERT ON project_repository_connections
WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
BEGIN SELECT RAISE(ABORT,'project_repository_scope_mismatch'); END;
CREATE TRIGGER IF NOT EXISTS trg_project_repository_scope_update
BEFORE UPDATE OF tenant_id,project_id ON project_repository_connections
WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
BEGIN SELECT RAISE(ABORT,'project_repository_scope_mismatch'); END;

CREATE TRIGGER IF NOT EXISTS trg_task_scope_insert
BEFORE INSERT ON tasks
WHEN (NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id)
  OR (NEW.agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id)
BEGIN SELECT RAISE(ABORT,'task_tenant_project_employee_mismatch'); END;
CREATE TRIGGER IF NOT EXISTS trg_task_scope_update
BEFORE UPDATE OF tenant_id,project_id,agent_id ON tasks
WHEN (NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id)
  OR (NEW.agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id)
BEGIN SELECT RAISE(ABORT,'task_tenant_project_employee_mismatch'); END;

CREATE TRIGGER IF NOT EXISTS trg_agent_run_scope_insert
BEFORE INSERT ON agent_runs
WHEN (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id
  OR (NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id)
  OR (NEW.task_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tasks t JOIN manager_assignments ma
      ON ma.tenant_id=t.tenant_id AND ma.project_id=t.project_id AND ma.employee_agent_id=NEW.agent_id
    WHERE t.id=NEW.task_id AND t.tenant_id=NEW.tenant_id AND t.agent_id=NEW.agent_id AND ma.status!='cancelled'
  ))
BEGIN SELECT RAISE(ABORT,'agent_run_triple_scope_mismatch'); END;
CREATE TRIGGER IF NOT EXISTS trg_agent_run_scope_update
BEFORE UPDATE OF tenant_id,agent_id,task_id ON agent_runs
WHEN (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id
  OR (NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id)
  OR (NEW.task_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tasks t JOIN manager_assignments ma
      ON ma.tenant_id=t.tenant_id AND ma.project_id=t.project_id AND ma.employee_agent_id=NEW.agent_id
    WHERE t.id=NEW.task_id AND t.tenant_id=NEW.tenant_id AND t.agent_id=NEW.agent_id AND ma.status!='cancelled'
  ))
BEGIN SELECT RAISE(ABORT,'agent_run_triple_scope_mismatch'); END;

CREATE TRIGGER IF NOT EXISTS trg_agent_job_scope_insert
BEFORE INSERT ON agent_jobs
WHEN (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id
  OR EXISTS (
    SELECT 1 FROM tasks t WHERE t.id=NEW.task_id AND t.agent_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM manager_assignments ma WHERE ma.tenant_id=t.tenant_id AND ma.project_id=t.project_id AND ma.employee_agent_id=t.agent_id AND ma.status!='cancelled')
  )
BEGIN SELECT RAISE(ABORT,'agent_job_triple_scope_mismatch'); END;
CREATE TRIGGER IF NOT EXISTS trg_agent_job_scope_update
BEFORE UPDATE OF tenant_id,task_id ON agent_jobs
WHEN (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id
  OR EXISTS (
    SELECT 1 FROM tasks t WHERE t.id=NEW.task_id AND t.agent_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM manager_assignments ma WHERE ma.tenant_id=t.tenant_id AND ma.project_id=t.project_id AND ma.employee_agent_id=t.agent_id AND ma.status!='cancelled')
  )
BEGIN SELECT RAISE(ABORT,'agent_job_triple_scope_mismatch'); END;

CREATE TRIGGER IF NOT EXISTS trg_agent_job_event_scope_insert
BEFORE INSERT ON agent_job_events
WHEN (SELECT tenant_id FROM agent_jobs WHERE id=NEW.job_id) IS NOT NEW.tenant_id
  OR NOT EXISTS (
    SELECT 1 FROM agent_jobs j JOIN tasks t ON t.id=j.task_id AND t.tenant_id=j.tenant_id
    WHERE j.id=NEW.job_id AND j.tenant_id=NEW.tenant_id
      AND (t.agent_id IS NULL OR EXISTS (
        SELECT 1 FROM manager_assignments ma WHERE ma.tenant_id=t.tenant_id AND ma.project_id=t.project_id
          AND ma.employee_agent_id=t.agent_id AND ma.status!='cancelled'
      ))
  )
BEGIN SELECT RAISE(ABORT,'agent_job_event_tenant_mismatch'); END;
CREATE TRIGGER IF NOT EXISTS trg_agent_job_event_scope_update
BEFORE UPDATE OF tenant_id,job_id ON agent_job_events
WHEN (SELECT tenant_id FROM agent_jobs WHERE id=NEW.job_id) IS NOT NEW.tenant_id
  OR NOT EXISTS (
    SELECT 1 FROM agent_jobs j JOIN tasks t ON t.id=j.task_id AND t.tenant_id=j.tenant_id
    WHERE j.id=NEW.job_id AND j.tenant_id=NEW.tenant_id
      AND (t.agent_id IS NULL OR EXISTS (
        SELECT 1 FROM manager_assignments ma WHERE ma.tenant_id=t.tenant_id AND ma.project_id=t.project_id
          AND ma.employee_agent_id=t.agent_id AND ma.status!='cancelled'
      ))
  )
BEGIN SELECT RAISE(ABORT,'agent_job_event_tenant_mismatch'); END;

-- Billing policy is intentionally not read or written by this migration.

-- Trust only asymmetric JWT algorithms. Public verification keys are provisioned
-- separately as Worker JWKS bindings; private signing keys never enter D1.
-- Preserve the existing supported asymmetric algorithms and remove HS256 from every
-- existing policy. Unknown algorithms are discarded rather than implicitly trusted.
UPDATE auth_trust_policies
SET allowed_algorithms_json = CASE
  WHEN EXISTS (
    SELECT 1 FROM json_each(auth_trust_policies.allowed_algorithms_json)
    WHERE value IN ('EdDSA','RS256','ES256')
  ) THEN (
    SELECT json_group_array(algorithm)
    FROM (
      SELECT DISTINCT value AS algorithm
      FROM json_each(auth_trust_policies.allowed_algorithms_json)
      WHERE value IN ('EdDSA','RS256','ES256')
      ORDER BY CASE value WHEN 'EdDSA' THEN 1 WHEN 'RS256' THEN 2 WHEN 'ES256' THEN 3 ELSE 4 END
    )
  )
  WHEN EXISTS (
    SELECT 1 FROM json_each(auth_trust_policies.allowed_algorithms_json)
    WHERE value='HS256'
  ) THEN '["EdDSA","RS256","ES256"]'
  ELSE '[]'
END
WHERE json_valid(allowed_algorithms_json);

INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
SELECT 'p0-owner-trust-' || t.id,t.id,'owner','oq-owner-auth','oq-owner-apps','["EdDSA","RS256","ES256"]',1
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM auth_trust_policies p WHERE p.tenant_id=t.id AND p.session_surface='owner');

INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
SELECT 'p0-personal-trust-' || t.id,t.id,'personal','oq-user-auth','oq-user-apps','["EdDSA","RS256","ES256"]',1
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM auth_trust_policies p WHERE p.tenant_id=t.id AND p.session_surface='personal');

INSERT INTO schema_migrations(version,name)
SELECT 32,'p0_runtime_schema_compatibility_and_kill_state'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=32);
