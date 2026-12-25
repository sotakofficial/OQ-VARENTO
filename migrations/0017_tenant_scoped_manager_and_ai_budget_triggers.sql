-- Restore tenant-scope invariants and the daily free-AI budget guard.
CREATE TRIGGER IF NOT EXISTS trg_ai_usage_neuron_ceiling
BEFORE UPDATE OF reserved_neurons ON ai_usage_daily
WHEN NEW.reserved_neurons > 8000
BEGIN
  SELECT RAISE(ABORT, 'daily_ai_free_budget_exceeded');
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_access_scope_insert
BEFORE INSERT ON manager_project_access
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_access_scope_update
BEFORE UPDATE ON manager_project_access
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_assignments_scope_insert
BEFORE INSERT ON manager_assignments
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id AND NEW.employee_agent_id IS NOT NULL THEN RAISE(ABORT,'employee tenant mismatch') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.tenant_id=NEW.tenant_id AND a.revoked_at IS NULL AND a.access_level IN ('work','manage')) THEN RAISE(ABORT,'manager has no work access to project') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_context_scope_insert
BEFORE INSERT ON manager_private_context
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context manager tenant mismatch') END;
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context project tenant mismatch') END;
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'manager has no project access') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_context_scope_update
BEFORE UPDATE ON manager_private_context
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context manager tenant mismatch') END;
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context project tenant mismatch') END;
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'manager has no project access') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_delegations_scope_insert
BEFORE INSERT ON manager_delegations
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.from_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'sender tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.to_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'recipient tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.from_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'sender has no project access') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.to_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'recipient has no project access') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_workspace_scope_insert
BEFORE INSERT ON project_workspaces
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'workspace project tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_workspace_scope_update
BEFORE UPDATE ON project_workspaces
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'workspace project tenant mismatch') END;
END;

INSERT INTO schema_migrations(version,name)
SELECT 17,'tenant_scoped_manager_and_ai_budget_triggers'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=17);
