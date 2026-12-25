-- OQ VARENTO D1 schema snapshot generated from the verified staging database on 2026-12-25.
-- Reference snapshot only: do not execute against an existing database as a migration.
-- Apply numbered migrations in order; this file is for schema review and disaster-recovery planning.
PRAGMA foreign_keys = ON;

-- Tables
CREATE TABLE agent_runs (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCAD --- TRUNCATED --- 593 chars;
CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TE --- TRUNCATED --- 379 chars;
CREATE TABLE ai_managers (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 displ --- TRUNCATED --- 639 chars;
CREATE TABLE ai_usage_daily (usage_date TEXT PRIMARY KEY, reserved_neurons INTEGER NOT NULL DEFAULT 0 CHECK(reserved_neurons  --- TRUNCATED --- 414 chars;
CREATE TABLE approvals (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE --- TRUNCATED --- 642 chars;
CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  a --- TRUNCATED --- 378 chars;
CREATE TABLE auth_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCAD --- TRUNCATED --- 340 chars;
CREATE TABLE billing_events (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,subscriptio --- TRUNCATED --- 592 chars;
CREATE TABLE conversation_messages (id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE  --- TRUNCATED --- 540 chars;
CREATE TABLE conversations (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,user_id TEXT --- TRUNCATED --- 546 chars;
CREATE TABLE feature_flags (
  key TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  mod --- TRUNCATED --- 218 chars;
CREATE TABLE feature_usage (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,feature_key --- TRUNCATED --- 356 chars;
CREATE TABLE login_attempts (id TEXT PRIMARY KEY, ip_hash TEXT NOT NULL, attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m --- TRUNCATED --- 207 chars;
CREATE TABLE manager_assignments (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE --- TRUNCATED --- 791 chars;
CREATE TABLE manager_delegations (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE --- TRUNCATED --- 645 chars;
CREATE TABLE manager_private_context (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASC --- TRUNCATED --- 664 chars;
CREATE TABLE manager_project_access (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCA --- TRUNCATED --- 543 chars;
CREATE TABLE output_branding_rules (id TEXT PRIMARY KEY,output_scope TEXT NOT NULL UNIQUE CHECK(output_scope IN ('customer_d --- TRUNCATED --- 342 chars;
CREATE TABLE owner_bootstrap_tokens (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, used_at --- TRUNCATED --- 203 chars;
CREATE TABLE password_reset_codes (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,code_has --- TRUNCATED --- 286 chars;
CREATE TABLE pending_registrations (id TEXT PRIMARY KEY,email TEXT NOT NULL COLLATE NOCASE UNIQUE,display_name TEXT NOT NULL --- TRUNCATED --- 350 chars;
CREATE TABLE plan_entitlements (id TEXT PRIMARY KEY,plan_id TEXT NOT NULL REFERENCES subscription_plans(id) ON DELETE CASCADE --- TRUNCATED --- 448 chars;
CREATE TABLE project_environments (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELE --- TRUNCATED --- 585 chars;
CREATE TABLE project_workspaces (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, --- TRUNCATED --- 643 chars;
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name --- TRUNCATED --- 322 chars;
CREATE TABLE schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT N --- TRUNCATED --- 177 chars;
CREATE TABLE subscription_plans (id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,audience TEXT NOT NULL CHEC --- TRUNCATED --- 595 chars;
CREATE TABLE subscriptions (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,plan_id TEXT --- TRUNCATED --- 675 chars;
CREATE TABLE system_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL --- TRUNCATED --- 174 chars;
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  project_ --- TRUNCATED --- 615 chars;
CREATE TABLE tenant_memberships (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NU --- TRUNCATED --- 350 chars;
CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tenant_type TEXT NOT NULL CHECK (tenant_type IN ('p --- TRUNCATED --- 223 chars;
CREATE TABLE treasury_accounts (id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,account_type TEXT NOT NULL C --- TRUNCATED --- 436 chars;
CREATE TABLE treasury_allocations (id TEXT PRIMARY KEY,revenue_source TEXT NOT NULL REFERENCES treasury_revenue_sources(code) --- TRUNCATED --- 501 chars;
CREATE TABLE treasury_audit_log (id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,resource_type TEXT NOT NULL,re --- TRUNCATED --- 251 chars;
CREATE TABLE treasury_journal_lines (id TEXT PRIMARY KEY,journal_id TEXT NOT NULL REFERENCES treasury_journals(id) ON DELETE  --- TRUNCATED --- 408 chars;
CREATE TABLE treasury_journals (id TEXT PRIMARY KEY,reference TEXT NOT NULL UNIQUE,entry_type TEXT NOT NULL CHECK(entry_type  --- TRUNCATED --- 575 chars;
CREATE TABLE treasury_payment_channels (id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,label TEXT NOT NULL,channel_type TEXT N --- TRUNCATED --- 833 chars;
CREATE TABLE treasury_payment_providers (id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,provider_name TEXT NOT NULL,provider_t --- TRUNCATED --- 885 chars;
CREATE TABLE treasury_payouts (id TEXT PRIMARY KEY,journal_id TEXT REFERENCES treasury_journals(id) ON DELETE RESTRICT,payee_ --- TRUNCATED --- 632 chars;
CREATE TABLE treasury_reconciliations (id TEXT PRIMARY KEY,channel_id TEXT REFERENCES treasury_payment_channels(id),period_st --- TRUNCATED --- 485 chars;
CREATE TABLE treasury_revenue_sources (code TEXT PRIMARY KEY,label TEXT NOT NULL,description TEXT,active INTEGER NOT NULL DE --- TRUNCATED --- 227 chars;
CREATE TABLE trend_items (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCAD --- TRUNCATED --- 414 chars;
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DE --- TRUNCATED --- 326 chars;
CREATE TABLE wallet_ledger (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
   --- TRUNCATED --- 490 chars;

-- Indexes
CREATE INDEX idx_agent_runs_tenant_status ON agent_runs(tenant_id,status,created_at);
CREATE INDEX idx_agents_tenant ON agents(tenant_id);
CREATE INDEX idx_agents_tenant_status ON agents(tenant_id,status);
CREATE INDEX idx_ai_usage_updated ON ai_usage_daily(updated_at);
CREATE INDEX idx_approvals_tenant_status ON approvals(tenant_id,status,created_at);
CREATE INDEX idx_audit_events_tenant_created ON audit_events(tenant_id,created_at);
CREATE INDEX idx_audit_tenant_created ON audit_events(tenant_id,created_at);
CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);
CREATE INDEX idx_auth_sessions_tenant_user ON auth_sessions(tenant_id,user_id);
CREATE INDEX idx_auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX idx_conversation_messages_timeline ON conversation_messages(conversation_id,created_at,id);
CREATE INDEX idx_conversations_user_updated ON conversations(tenant_id,user_id,status,updated_at DESC);
CREATE INDEX idx_env_tenant_project ON project_environments(tenant_id,project_id);
CREATE INDEX idx_login_attempts_ip_time ON login_attempts(ip_hash,attempted_at);
CREATE INDEX idx_manager_access_scope ON manager_project_access(tenant_id, manager_id, project_id, revoked_at);
CREATE INDEX idx_manager_assignments_queue ON manager_assignments(tenant_id, manager_id, status, created_at);
CREATE INDEX idx_manager_context_scope ON manager_private_context(tenant_id, manager_id, project_id, visibility);
CREATE INDEX idx_manager_delegations_to ON manager_delegations(tenant_id, to_manager_id, status);
CREATE INDEX idx_memberships_user ON tenant_memberships(user_id);
CREATE INDEX idx_memberships_user_tenant ON tenant_memberships(user_id,tenant_id);
CREATE INDEX idx_password_reset_user_created ON password_reset_codes(user_id,created_at DESC);
CREATE INDEX idx_pending_registrations_expiry ON pending_registrations(expires_at);
CREATE INDEX idx_project_workspaces_project ON project_workspaces(tenant_id, project_id);
CREATE INDEX idx_projects_tenant ON projects(tenant_id);
CREATE INDEX idx_sessions_user_expiry ON auth_sessions(user_id,expires_at);
CREATE INDEX idx_subscriptions_tenant_status ON subscriptions(tenant_id,status);
CREATE INDEX idx_tasks_tenant_status ON tasks(tenant_id,status);
CREATE INDEX idx_tasks_tenant_status_priority ON tasks(tenant_id,status,priority);
CREATE UNIQUE INDEX idx_tenant_single_owner ON tenant_memberships(tenant_id) WHERE role='owner';
CREATE INDEX idx_treasury_journals_source ON treasury_journals(source_category,status,created_at);
CREATE INDEX idx_treasury_lines_account ON treasury_journal_lines(account_id,created_at);
CREATE INDEX idx_trend_items_tenant_time ON trend_items(tenant_id,observed_at);
CREATE INDEX idx_trends_tenant_observed ON trend_items(tenant_id,observed_at);
CREATE UNIQUE INDEX idx_users_email_ci ON users(lower(email)) WHERE email IS NOT NULL;
CREATE INDEX idx_wallet_tenant_created ON wallet_ledger(tenant_id,created_at);

-- Triggers
CREATE TRIGGER trg_agent_runs_scope_insert
BEFORE INSERT ON agent_runs
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM age --- TRUNCATED --- 405 chars;
CREATE TRIGGER trg_agent_runs_scope_update
BEFORE UPDATE ON agent_runs
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM age --- TRUNCATED --- 405 chars;
CREATE TRIGGER trg_agent_runs_tenant_insert BEFORE INSERT ON agent_runs BEGIN SELECT RAISE(ABORT,'tenant_mismatch_agent') WHE --- TRUNCATED --- 374 chars;
CREATE TRIGGER trg_agent_runs_tenant_update BEFORE UPDATE OF tenant_id,agent_id,task_id ON agent_runs BEGIN SELECT RAISE(ABOR --- TRUNCATED --- 404 chars;
CREATE TRIGGER trg_ai_usage_neuron_ceiling BEFORE UPDATE OF reserved_neurons ON ai_usage_daily WHEN NEW.reserved_neurons>800 --- TRUNCATED --- 188 chars;
CREATE TRIGGER trg_approvals_actor_scope_insert
BEFORE INSERT ON approvals
BEGIN
  SELECT CASE WHEN NEW.requested_by IS NO --- TRUNCATED --- 524 chars;
CREATE TRIGGER trg_approvals_actor_scope_update
BEFORE UPDATE ON approvals
BEGIN
  SELECT CASE WHEN NEW.requested_by IS NO --- TRUNCATED --- 524 chars;
CREATE TRIGGER trg_approvals_decider_membership BEFORE UPDATE OF decided_by,status ON approvals WHEN NEW.decided_by IS NOT N --- TRUNCATED --- 294 chars;
CREATE TRIGGER trg_approvals_requester_membership BEFORE INSERT ON approvals WHEN NEW.requested_by IS NOT NULL BEGIN SELECT  --- TRUNCATED --- 281 chars;
CREATE TRIGGER trg_audit_actor_membership BEFORE INSERT ON audit_events WHEN NEW.actor_user_id IS NOT NULL BEGIN SELECT RAIS --- TRUNCATED --- 274 chars;
CREATE TRIGGER trg_audit_actor_membership_update BEFORE UPDATE OF actor_user_id,tenant_id ON audit_events WHEN NEW.actor_use --- TRUNCATED --- 308 chars;
CREATE TRIGGER trg_audit_events_actor_scope_insert
BEFORE INSERT ON audit_events
WHEN NEW.actor_user_id IS NOT NULL
BEGI --- TRUNCATED --- 309 chars;
CREATE TRIGGER trg_audit_events_actor_scope_update
BEFORE UPDATE ON audit_events
WHEN NEW.actor_user_id IS NOT NULL
BEGI --- TRUNCATED --- 309 chars;
CREATE TRIGGER trg_auth_session_active_user BEFORE INSERT ON auth_sessions BEGIN SELECT RAISE(ABORT,'session_user_inactive') --- TRUNCATED --- 208 chars;
CREATE TRIGGER trg_auth_session_update_active_user BEFORE UPDATE OF user_id,revoked_at,expires_at ON auth_sessions WHEN NEW. --- TRUNCATED --- 276 chars;
CREATE TRIGGER trg_env_tenant_insert BEFORE INSERT ON project_environments BEGIN SELECT RAISE(ABORT,'tenant_mismatch_project --- TRUNCATED --- 224 chars;
CREATE TRIGGER trg_env_tenant_update BEFORE UPDATE OF tenant_id,project_id ON project_environments BEGIN SELECT RAISE(ABORT, --- TRUNCATED --- 248 chars;
CREATE TRIGGER trg_manager_access_scope_insert BEFORE INSERT ON manager_project_access
BEGIN
 SELECT CASE WHEN (SELECT tena --- TRUNCATED --- 389 chars;
CREATE TRIGGER trg_manager_access_scope_update BEFORE UPDATE ON manager_project_access
BEGIN
 SELECT CASE WHEN (SELECT tena --- TRUNCATED --- 389 chars;
CREATE TRIGGER trg_manager_assignments_scope_insert BEFORE INSERT ON manager_assignments
BEGIN
 SELECT CASE WHEN (SELECT te --- TRUNCATED --- 874 chars;
CREATE TRIGGER trg_manager_assignments_scope_update
BEFORE UPDATE ON manager_assignments
BEGIN
  SELECT CASE WHEN (SELEC --- TRUNCATED --- 1,233 chars;
CREATE TRIGGER trg_manager_assignments_task_scope_insert
BEFORE INSERT ON manager_assignments
WHEN NEW.task_id IS NOT NULL --- TRUNCATED --- 431 chars;
CREATE TRIGGER trg_manager_context_scope_insert BEFORE INSERT ON manager_private_context
BEGIN
 SELECT CASE WHEN (SELECT te --- TRUNCATED --- 685 chars;
CREATE TRIGGER trg_manager_context_scope_update BEFORE UPDATE ON manager_private_context
BEGIN
 SELECT CASE WHEN (SELECT te --- TRUNCATED --- 685 chars;
CREATE TRIGGER trg_manager_delegations_actor_scope_insert
BEFORE INSERT ON manager_delegations
WHEN NEW.shared_by IS NOT N --- TRUNCATED --- 320 chars;
CREATE TRIGGER trg_manager_delegations_scope_insert BEFORE INSERT ON manager_delegations
BEGIN
 SELECT CASE WHEN (SELECT te --- TRUNCATED --- 989 chars;
CREATE TRIGGER trg_manager_delegations_scope_update
BEFORE UPDATE ON manager_delegations
BEGIN
  SELECT CASE WHEN (SELEC --- TRUNCATED --- 1,209 chars;
CREATE TRIGGER trg_manager_workspace_scope_insert BEFORE INSERT ON project_workspaces
BEGIN
 SELECT CASE WHEN (SELECT tena --- TRUNCATED --- 250 chars;
CREATE TRIGGER trg_manager_workspace_scope_update BEFORE UPDATE ON project_workspaces
BEGIN
 SELECT CASE WHEN (SELECT tena --- TRUNCATED --- 250 chars;
CREATE TRIGGER trg_membership_insert_valid_refs BEFORE INSERT ON tenant_memberships BEGIN SELECT RAISE(ABORT,'membership_ten --- TRUNCATED --- 331 chars;
CREATE TRIGGER trg_membership_keep_owner_delete BEFORE DELETE ON tenant_memberships WHEN OLD.role='owner' BEGIN SELECT RAISE --- TRUNCATED --- 261 chars;
CREATE TRIGGER trg_membership_keep_owner_update BEFORE UPDATE OF role,tenant_id ON tenant_memberships WHEN OLD.role='owner'  --- TRUNCATED --- 301 chars;
CREATE TRIGGER trg_membership_update_valid_refs BEFORE UPDATE OF tenant_id,user_id,role ON tenant_memberships BEGIN SELECT RA --- TRUNCATED --- 357 chars;
CREATE TRIGGER trg_project_environments_scope_insert
BEFORE INSERT ON project_environments
BEGIN
  SELECT CASE WHEN (SELE --- TRUNCATED --- 258 chars;
CREATE TRIGGER trg_project_environments_scope_update
BEFORE UPDATE ON project_environments
BEGIN
  SELECT CASE WHEN (SELE --- TRUNCATED --- 258 chars;
CREATE TRIGGER trg_tasks_scope_insert
BEFORE INSERT ON tasks
BEGIN
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELE --- TRUNCATED --- 426 chars;
CREATE TRIGGER trg_tasks_scope_update
BEFORE UPDATE ON tasks
BEGIN
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELE --- TRUNCATED --- 426 chars;
CREATE TRIGGER trg_tasks_tenant_insert BEFORE INSERT ON tasks BEGIN SELECT RAISE(ABORT,'tenant_mismatch_project') WHERE NEW.p --- TRUNCATED --- 405 chars;
CREATE TRIGGER trg_tasks_tenant_update BEFORE UPDATE OF tenant_id,project_id,agent_id ON tasks BEGIN SELECT RAISE(ABORT,'tena --- TRUNCATED --- 438 chars;
CREATE TRIGGER trg_treasury_no_journal_rewrite BEFORE UPDATE ON treasury_journals WHEN OLD.status IN ('posted','voided','rev --- TRUNCATED --- 191 chars;
CREATE TRIGGER trg_treasury_no_line_delete_after_post BEFORE DELETE ON treasury_journal_lines WHEN (SELECT status FROM treas --- TRUNCATED --- 256 chars;
CREATE TRIGGER trg_treasury_no_line_insert_after_post BEFORE INSERT ON treasury_journal_lines WHEN (SELECT status FROM treas --- TRUNCATED --- 256 chars;
CREATE TRIGGER trg_treasury_no_line_update_after_post BEFORE UPDATE ON treasury_journal_lines WHEN (SELECT status FROM treas --- TRUNCATED --- 256 chars;
CREATE TRIGGER trg_treasury_post_balanced BEFORE UPDATE OF status ON treasury_journals WHEN NEW.status='posted' AND OLD.statu --- TRUNCATED --- 605 chars;
