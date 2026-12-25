-- Durable agent execution control plane.
-- Additive only: existing task/run data is preserved.
CREATE TABLE IF NOT EXISTS agent_runtime_controls (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  kill_switch_enabled INTEGER NOT NULL DEFAULT 0 CHECK (kill_switch_enabled IN (0,1)),
  max_parallel_agents INTEGER NOT NULL DEFAULT 3 CHECK (max_parallel_agents BETWEEN 1 AND 20),
  daily_cost_limit_minor INTEGER NOT NULL DEFAULT 0 CHECK (daily_cost_limit_minor >= 0),
  daily_cost_currency TEXT NOT NULL DEFAULT 'USD' CHECK (daily_cost_currency IN ('USD','EGP')),
  require_approval_for_external_actions INTEGER NOT NULL DEFAULT 1 CHECK (require_approval_for_external_actions IN (0,1)),
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT OR IGNORE INTO agent_runtime_controls(tenant_id)
SELECT id FROM tenants;

CREATE TABLE IF NOT EXISTS agent_jobs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','scheduled','running','succeeded','failed','cancelled')),
  priority INTEGER NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
  scheduled_at TEXT,
  next_attempt_at TEXT,
  lease_expires_at TEXT,
  worker_id TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 10),
  last_error_code TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id, task_id)
);

CREATE INDEX IF NOT EXISTS idx_agent_jobs_queue
  ON agent_jobs(tenant_id, status, priority DESC, next_attempt_at, created_at);
CREATE INDEX IF NOT EXISTS idx_agent_jobs_lease
  ON agent_jobs(status, lease_expires_at);

CREATE TABLE IF NOT EXISTS agent_job_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES agent_jobs(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload_json)),
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_agent_job_events_timeline
  ON agent_job_events(tenant_id, job_id, created_at);

CREATE TRIGGER IF NOT EXISTS trg_agent_jobs_tenant_insert
BEFORE INSERT ON agent_jobs
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'agent_job_task_tenant_mismatch') END;
  SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by
  ) THEN RAISE(ABORT,'agent_job_creator_tenant_mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_jobs_tenant_update
BEFORE UPDATE ON agent_jobs
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'agent_job_task_tenant_mismatch') END;
  SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by
  ) THEN RAISE(ABORT,'agent_job_creator_tenant_mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_job_events_scope_insert
BEFORE INSERT ON agent_job_events
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM agent_jobs WHERE id=NEW.job_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'agent_job_event_tenant_mismatch') END;
  SELECT CASE WHEN NEW.actor_user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.actor_user_id
  ) THEN RAISE(ABORT,'agent_job_event_actor_tenant_mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_runtime_controls_actor_scope
BEFORE UPDATE ON agent_runtime_controls
WHEN NEW.updated_by IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.updated_by
  ) THEN RAISE(ABORT,'agent_runtime_control_actor_tenant_mismatch') END;
END;

INSERT INTO schema_migrations(version,name)
SELECT 20,'durable_agent_runtime_control_plane'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=20);
