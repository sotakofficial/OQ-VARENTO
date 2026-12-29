-- Tenant-scoped durable reservations for project AI dispatch jobs only.
-- A row is a project AI dispatch job only when idempotency_key IS NOT NULL.
-- Legacy/manual/non-AI agent_jobs remain outside DispatchStore queue and neuron ceilings.
-- Existing agent_jobs / agent_job_events columns and tenant triggers are preserved.
ALTER TABLE agent_jobs ADD COLUMN idempotency_key TEXT;
ALTER TABLE agent_jobs ADD COLUMN job_type TEXT;
ALTER TABLE agent_jobs ADD COLUMN estimated_neurons INTEGER NOT NULL DEFAULT 0 CHECK(estimated_neurons BETWEEN 0 AND 8000);
ALTER TABLE agent_jobs ADD COLUMN dispatch_budget_date TEXT;
ALTER TABLE agent_jobs ADD COLUMN dispatch_queue_limit INTEGER NOT NULL DEFAULT 100 CHECK(dispatch_queue_limit BETWEEN 1 AND 1000);
ALTER TABLE agent_jobs ADD COLUMN delegate_employee_code TEXT;

-- UNIQUE(tenant_id,task_id) is already enforced by migration 0020; do not add a second constraint.
CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_jobs_tenant_idempotency_unique
  ON agent_jobs(tenant_id,idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS tenant_neuron_budget (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  usage_date TEXT NOT NULL,
  reserved_neurons INTEGER NOT NULL DEFAULT 0 CHECK(reserved_neurons BETWEEN 0 AND 8000),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(tenant_id,usage_date)
);

CREATE TABLE IF NOT EXISTS tenant_dispatch_circuit_states (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  integration TEXT NOT NULL CHECK(length(integration) BETWEEN 1 AND 80),
  failures INTEGER NOT NULL DEFAULT 0 CHECK(failures>=0),
  open_until_ms INTEGER NOT NULL DEFAULT 0 CHECK(open_until_ms>=0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(tenant_id,integration)
);

CREATE TRIGGER IF NOT EXISTS trg_agent_jobs_dispatch_reservation_insert
BEFORE INSERT ON agent_jobs
WHEN NEW.idempotency_key IS NOT NULL
BEGIN
  SELECT CASE WHEN NEW.dispatch_budget_date IS NULL OR NEW.job_type IS NULL
    OR NEW.estimated_neurons<0 OR NEW.estimated_neurons>8000
    THEN RAISE(ABORT,'dispatch_reservation_invalid') END;
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM agent_runtime_controls c
    WHERE c.tenant_id=NEW.tenant_id AND c.kill_switch_enabled=0
      AND c.max_parallel_agents BETWEEN 1 AND 20
  ) THEN RAISE(ABORT,'dispatch_runtime_control_hold') END;
  SELECT CASE WHEN (
    SELECT COUNT(*) FROM agent_jobs j
    WHERE j.tenant_id=NEW.tenant_id AND j.idempotency_key IS NOT NULL
      AND j.status IN ('queued','scheduled','running')
  )>=NEW.dispatch_queue_limit THEN RAISE(ABORT,'dispatch_backpressure') END;
  SELECT CASE WHEN COALESCE((
    SELECT b.reserved_neurons FROM tenant_neuron_budget b
    WHERE b.tenant_id=NEW.tenant_id AND b.usage_date=NEW.dispatch_budget_date
  ),0)+NEW.estimated_neurons>8000 THEN RAISE(ABORT,'dispatch_budget_hold') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_jobs_dispatch_reservation_update
BEFORE UPDATE OF idempotency_key,job_type,estimated_neurons,dispatch_budget_date,dispatch_queue_limit,delegate_employee_code
ON agent_jobs
WHEN OLD.idempotency_key IS NULL AND NEW.idempotency_key IS NOT NULL
BEGIN
  SELECT CASE WHEN NEW.dispatch_budget_date IS NULL OR NEW.job_type IS NULL
    OR NEW.estimated_neurons<0 OR NEW.estimated_neurons>8000
    THEN RAISE(ABORT,'dispatch_reservation_invalid') END;
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM agent_runtime_controls c
    WHERE c.tenant_id=NEW.tenant_id AND c.kill_switch_enabled=0
      AND c.max_parallel_agents BETWEEN 1 AND 20
  ) THEN RAISE(ABORT,'dispatch_runtime_control_hold') END;
  SELECT CASE WHEN (
    SELECT COUNT(*) FROM agent_jobs j
    WHERE j.tenant_id=NEW.tenant_id AND j.id<>NEW.id
      AND j.idempotency_key IS NOT NULL
      AND j.status IN ('queued','scheduled','running')
  )>=NEW.dispatch_queue_limit THEN RAISE(ABORT,'dispatch_backpressure') END;
  SELECT CASE WHEN COALESCE((
    SELECT b.reserved_neurons FROM tenant_neuron_budget b
    WHERE b.tenant_id=NEW.tenant_id AND b.usage_date=NEW.dispatch_budget_date
  ),0)+NEW.estimated_neurons>8000 THEN RAISE(ABORT,'dispatch_budget_hold') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_jobs_dispatch_idempotency_immutable
BEFORE UPDATE OF idempotency_key ON agent_jobs
WHEN OLD.idempotency_key IS NOT NULL AND NEW.idempotency_key IS NOT OLD.idempotency_key
BEGIN
  SELECT RAISE(ABORT,'dispatch_idempotency_key_immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_jobs_dispatch_budget_insert
AFTER INSERT ON agent_jobs
WHEN NEW.idempotency_key IS NOT NULL
BEGIN
  INSERT INTO tenant_neuron_budget(tenant_id,usage_date,reserved_neurons,updated_at)
  VALUES(NEW.tenant_id,NEW.dispatch_budget_date,NEW.estimated_neurons,NEW.updated_at)
  ON CONFLICT(tenant_id,usage_date) DO UPDATE
  SET reserved_neurons=tenant_neuron_budget.reserved_neurons+NEW.estimated_neurons,
      updated_at=NEW.updated_at;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_jobs_dispatch_budget_update
AFTER UPDATE OF idempotency_key ON agent_jobs
WHEN OLD.idempotency_key IS NULL AND NEW.idempotency_key IS NOT NULL
BEGIN
  INSERT INTO tenant_neuron_budget(tenant_id,usage_date,reserved_neurons,updated_at)
  VALUES(NEW.tenant_id,NEW.dispatch_budget_date,NEW.estimated_neurons,NEW.updated_at)
  ON CONFLICT(tenant_id,usage_date) DO UPDATE
  SET reserved_neurons=tenant_neuron_budget.reserved_neurons+NEW.estimated_neurons,
      updated_at=NEW.updated_at;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_jobs_dispatch_reservation_immutable
BEFORE UPDATE OF estimated_neurons,dispatch_budget_date,job_type,dispatch_queue_limit,delegate_employee_code
ON agent_jobs
WHEN OLD.idempotency_key IS NOT NULL AND (
  NEW.estimated_neurons IS NOT OLD.estimated_neurons OR
  NEW.dispatch_budget_date IS NOT OLD.dispatch_budget_date OR
  NEW.job_type IS NOT OLD.job_type OR
  NEW.dispatch_queue_limit IS NOT OLD.dispatch_queue_limit OR
  NEW.delegate_employee_code IS NOT OLD.delegate_employee_code
)
BEGIN
  SELECT RAISE(ABORT,'dispatch_reservation_immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_tenant_neuron_budget_no_decrease
BEFORE UPDATE OF reserved_neurons ON tenant_neuron_budget
WHEN NEW.reserved_neurons<OLD.reserved_neurons
BEGIN
  SELECT RAISE(ABORT,'tenant_neuron_budget_append_only');
END;

INSERT INTO schema_migrations(version,name)
SELECT 34,'tenant_d1_dispatch_store'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=34);
