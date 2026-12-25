-- Extend tenant consistency checks to projects, tasks, runs, approvals, and audit actors.
CREATE TRIGGER IF NOT EXISTS trg_tasks_scope_insert
BEFORE INSERT ON tasks
BEGIN
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'task project tenant mismatch') END;
  SELECT CASE WHEN NEW.agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'task agent tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_tasks_scope_update
BEFORE UPDATE ON tasks
BEGIN
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'task project tenant mismatch') END;
  SELECT CASE WHEN NEW.agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'task agent tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_assignments_scope_update
BEFORE UPDATE ON manager_assignments
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
  SELECT CASE WHEN NEW.employee_agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee tenant mismatch') END;
  SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'assignment task tenant mismatch') END;
  SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT project_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.project_id THEN RAISE(ABORT,'assignment task project mismatch') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.tenant_id=NEW.tenant_id AND a.revoked_at IS NULL AND a.access_level IN ('work','manage')) THEN RAISE(ABORT,'manager has no work access to project') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_assignments_task_scope_insert
BEFORE INSERT ON manager_assignments
WHEN NEW.task_id IS NOT NULL
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'assignment task tenant mismatch') END;
  SELECT CASE WHEN (SELECT project_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.project_id THEN RAISE(ABORT,'assignment task project mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_delegations_scope_update
BEFORE UPDATE ON manager_delegations
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.from_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'sender tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.to_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'recipient tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
  SELECT CASE WHEN NEW.shared_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.shared_by) THEN RAISE(ABORT,'delegation actor tenant mismatch') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.from_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'sender has no project access') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.to_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'recipient has no project access') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_manager_delegations_actor_scope_insert
BEFORE INSERT ON manager_delegations
WHEN NEW.shared_by IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.shared_by) THEN RAISE(ABORT,'delegation actor tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_project_environments_scope_insert
BEFORE INSERT ON project_environments
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'environment project tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_project_environments_scope_update
BEFORE UPDATE ON project_environments
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'environment project tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_runs_scope_insert
BEFORE INSERT ON agent_runs
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent run agent tenant mismatch') END;
  SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent run task tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_agent_runs_scope_update
BEFORE UPDATE ON agent_runs
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent run agent tenant mismatch') END;
  SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent run task tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_events_actor_scope_insert
BEFORE INSERT ON audit_events
WHEN NEW.actor_user_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.actor_user_id) THEN RAISE(ABORT,'audit actor tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_events_actor_scope_update
BEFORE UPDATE ON audit_events
WHEN NEW.actor_user_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.actor_user_id) THEN RAISE(ABORT,'audit actor tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_approvals_actor_scope_insert
BEFORE INSERT ON approvals
BEGIN
  SELECT CASE WHEN NEW.requested_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.requested_by) THEN RAISE(ABORT,'approval requester tenant mismatch') END;
  SELECT CASE WHEN NEW.decided_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.decided_by) THEN RAISE(ABORT,'approval decider tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_approvals_actor_scope_update
BEFORE UPDATE ON approvals
BEGIN
  SELECT CASE WHEN NEW.requested_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.requested_by) THEN RAISE(ABORT,'approval requester tenant mismatch') END;
  SELECT CASE WHEN NEW.decided_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.decided_by) THEN RAISE(ABORT,'approval decider tenant mismatch') END;
END;

INSERT INTO schema_migrations(version,name)
SELECT 19,'tenant_scoped_projects_tasks_runs_and_audit'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=19);
