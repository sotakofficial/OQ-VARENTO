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


-- Verified Staging D1 schema expansion, migration 0029 (2026-12-26).
-- The live Staging database reports 91 tables, 104 triggers, and schema version 29.
-- The following additive DDL and catalog seed are included for schema reconstruction reference.
-- OQ VARENTO Phase 2 — additive domain schema expansion.
-- Migration 0029. Never run this reference file directly against Production.
-- Existing tenants, users, memberships, subscriptions, wallet, tasks, approvals,
-- managers, agents and conversations remain the source of truth.
-- Credential values and provider secrets MUST live outside D1 in a secret manager.

CREATE TABLE IF NOT EXISTS tenant_roles (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_system INTEGER NOT NULL DEFAULT 0 CHECK(is_system IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,role_key)
);
CREATE TABLE IF NOT EXISTS tenant_role_permissions (
  tenant_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  permission_key TEXT NOT NULL,
  effect TEXT NOT NULL DEFAULT 'allow' CHECK(effect IN ('allow','deny')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(tenant_id,role_id,permission_key),
  FOREIGN KEY(tenant_id,role_id) REFERENCES tenant_roles(tenant_id,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS user_role_bindings (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL,
  granted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(tenant_id,user_id,role_id),
  FOREIGN KEY(tenant_id,role_id) REFERENCES tenant_roles(tenant_id,id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS brand_kits (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  logo_asset_ref TEXT,
  color_tokens_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(color_tokens_json)),
  typography_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(typography_json)),
  voice_guidelines TEXT,
  audience_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(audience_json)),
  prohibited_content_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(prohibited_content_json)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);

CREATE TABLE IF NOT EXISTS employee_memories (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  memory_tier TEXT NOT NULL CHECK(memory_tier IN ('short_term','semantic','episodic')),
  namespace_key TEXT NOT NULL,
  content_text TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'user_or_owner_input',
  source_ref TEXT,
  sensitivity TEXT NOT NULL DEFAULT 'internal' CHECK(sensitivity IN ('public','internal','confidential','restricted')),
  consent_state TEXT NOT NULL DEFAULT 'approved' CHECK(consent_state IN ('approved','pending','denied','revoked')),
  expires_at TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);
CREATE INDEX IF NOT EXISTS idx_employee_memories_lookup
  ON employee_memories(tenant_id,employee_agent_id,memory_tier,namespace_key,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_employee_memories_expiry
  ON employee_memories(expires_at) WHERE expires_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS employee_memory_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  memory_id TEXT,
  event_type TEXT NOT NULL CHECK(event_type IN ('created','read','corrected','expired','deleted','exported','consent_revoked')),
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json)),
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_employee_memory_events_timeline
  ON employee_memory_events(tenant_id,employee_agent_id,created_at DESC);
CREATE TABLE IF NOT EXISTS employee_evaluations (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  evaluator_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
  evaluator_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  evaluation_suite TEXT NOT NULL,
  language_code TEXT NOT NULL DEFAULT 'ar',
  scores_json TEXT NOT NULL CHECK(json_valid(scores_json)),
  passed INTEGER NOT NULL CHECK(passed IN (0,1)),
  evidence_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(evidence_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_employee_evaluations_agent
  ON employee_evaluations(tenant_id,employee_agent_id,created_at DESC);

CREATE TABLE IF NOT EXISTS agent_teams (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','paused','archived')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);
CREATE TABLE IF NOT EXISTS agent_team_members (
  tenant_id TEXT NOT NULL,
  team_id TEXT NOT NULL,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'specialist',
  sequence_no INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(tenant_id,team_id,employee_agent_id),
  FOREIGN KEY(tenant_id,team_id) REFERENCES agent_teams(tenant_id,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS agent_workflows (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  team_id TEXT REFERENCES agent_teams(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  definition_json TEXT NOT NULL CHECK(json_valid(definition_json)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','paused','archived')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);

CREATE TABLE IF NOT EXISTS tool_catalog (
  provider_key TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  category TEXT NOT NULL,
  official_url TEXT,
  integration_kind TEXT NOT NULL DEFAULT 'unverified' CHECK(integration_kind IN ('oauth','api_key','mcp','local','browser_manual','unsupported','unverified')),
  sort_order INTEGER NOT NULL UNIQUE CHECK(sort_order BETWEEN 1 AND 46),
  capability_manifest_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(capability_manifest_json)),
  pricing_state TEXT NOT NULL DEFAULT 'unknown' CHECK(pricing_state IN ('free_verified','paid_verified','mixed_verified','unknown')),
  verification_source TEXT,
  verified_at TEXT,
  enabled_globally INTEGER NOT NULL DEFAULT 0 CHECK(enabled_globally IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS tenant_tool_connections (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  provider_key TEXT NOT NULL REFERENCES tool_catalog(provider_key) ON DELETE RESTRICT,
  owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  connection_scope TEXT NOT NULL DEFAULT 'tenant' CHECK(connection_scope IN ('personal','tenant','owner_only')),
  connection_state TEXT NOT NULL DEFAULT 'not_started' CHECK(connection_state IN ('not_started','registration_required','account_confirmed','pending','connected','verified','limited','revoked','error')),
  credential_secret_ref TEXT,
  provider_account_ref TEXT,
  granted_scopes_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(granted_scopes_json)),
  health_evidence_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(health_evidence_json)),
  last_verified_at TEXT,
  disconnected_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,provider_key,owner_user_id,connection_scope)
);
CREATE INDEX IF NOT EXISTS idx_tool_connections_tenant_state
  ON tenant_tool_connections(tenant_id,connection_state,provider_key);
CREATE TABLE IF NOT EXISTS employee_tool_grants (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  connection_id TEXT NOT NULL REFERENCES tenant_tool_connections(id) ON DELETE CASCADE,
  capability_key TEXT NOT NULL,
  grant_effect TEXT NOT NULL DEFAULT 'allow' CHECK(grant_effect IN ('allow','deny')),
  approval_required INTEGER NOT NULL DEFAULT 1 CHECK(approval_required IN (0,1)),
  granted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(tenant_id,employee_agent_id,connection_id,capability_key)
);

CREATE TABLE IF NOT EXISTS voice_sessions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  director_kind TEXT NOT NULL CHECK(director_kind IN ('personal','owner')),
  conversation_id TEXT,
  provider_key TEXT,
  session_state TEXT NOT NULL DEFAULT 'created' CHECK(session_state IN ('created','active','interrupted','completed','failed','expired')),
  language_code TEXT NOT NULL DEFAULT 'ar',
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ended_at TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json))
);
CREATE INDEX IF NOT EXISTS idx_voice_sessions_owner
  ON voice_sessions(tenant_id,user_id,started_at DESC);

CREATE TABLE IF NOT EXISTS generated_apps (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  brand_kit_id TEXT,
  name TEXT NOT NULL,
  app_kind TEXT NOT NULL DEFAULT 'web' CHECK(app_kind IN ('web','pwa','mobile','api','other')),
  lifecycle_state TEXT NOT NULL DEFAULT 'draft' CHECK(lifecycle_state IN ('draft','preview','approved','deployed','suspended','archived')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id),
  FOREIGN KEY(tenant_id,brand_kit_id) REFERENCES brand_kits(tenant_id,id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS app_versions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES generated_apps(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK(version_number > 0),
  source_commit TEXT,
  artifact_ref TEXT,
  manifest_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(manifest_json)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,app_id,version_number)
);
CREATE TABLE IF NOT EXISTS deployments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES generated_apps(id) ON DELETE CASCADE,
  app_version_id TEXT NOT NULL REFERENCES app_versions(id) ON DELETE RESTRICT,
  environment TEXT NOT NULL CHECK(environment IN ('development','staging','production')),
  deployment_state TEXT NOT NULL DEFAULT 'queued' CHECK(deployment_state IN ('queued','running','succeeded','failed','rolled_back','cancelled')),
  target_ref TEXT,
  approval_id TEXT REFERENCES approvals(id) ON DELETE RESTRICT,
  provider_deployment_ref TEXT,
  evidence_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(evidence_json)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_deployments_tenant_environment
  ON deployments(tenant_id,environment,created_at DESC);
CREATE TABLE IF NOT EXISTS seo_indexing_jobs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES generated_apps(id) ON DELETE CASCADE,
  canonical_url TEXT NOT NULL,
  job_kind TEXT NOT NULL CHECK(job_kind IN ('sitemap','inspection','indexing_notification','structured_data_audit','broken_link_audit')),
  job_state TEXT NOT NULL DEFAULT 'queued' CHECK(job_state IN ('queued','running','succeeded','failed','unsupported','approval_required')),
  provider_key TEXT,
  result_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(result_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_seo_jobs_queue
  ON seo_indexing_jobs(tenant_id,job_state,created_at);

CREATE TABLE IF NOT EXISTS video_projects (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  brand_kit_id TEXT,
  title TEXT NOT NULL,
  production_state TEXT NOT NULL DEFAULT 'idea' CHECK(production_state IN ('idea','research','script','assets','editing','review','approved','scheduled','published','failed','archived')),
  source_brief TEXT NOT NULL DEFAULT '',
  script_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(script_json)),
  media_manifest_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(media_manifest_json)),
  rights_review_state TEXT NOT NULL DEFAULT 'pending' CHECK(rights_review_state IN ('pending','approved','rejected','needs_review')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id),
  FOREIGN KEY(tenant_id,brand_kit_id) REFERENCES brand_kits(tenant_id,id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS social_channels (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  platform_key TEXT NOT NULL CHECK(platform_key IN ('youtube','tiktok','instagram','x','facebook','linkedin','other')),
  channel_name TEXT NOT NULL,
  external_account_ref TEXT,
  connection_id TEXT REFERENCES tenant_tool_connections(id) ON DELETE SET NULL,
  channel_state TEXT NOT NULL DEFAULT 'disconnected' CHECK(channel_state IN ('disconnected','pending','connected','limited','error','revoked')),
  capability_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(capability_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);
CREATE TABLE IF NOT EXISTS scheduled_posts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  video_project_id TEXT REFERENCES video_projects(id) ON DELETE SET NULL,
  social_channel_id TEXT NOT NULL REFERENCES social_channels(id) ON DELETE CASCADE,
  scheduled_for TEXT NOT NULL,
  post_payload_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(post_payload_json)),
  post_state TEXT NOT NULL DEFAULT 'draft' CHECK(post_state IN ('draft','approval_required','approved','scheduled','publishing','published','failed','cancelled')),
  approval_id TEXT REFERENCES approvals(id) ON DELETE RESTRICT,
  external_post_ref TEXT,
  result_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(result_json)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_scheduled_posts_queue
  ON scheduled_posts(tenant_id,post_state,scheduled_for);
CREATE TABLE IF NOT EXISTS channel_audits (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  social_channel_id TEXT NOT NULL REFERENCES social_channels(id) ON DELETE CASCADE,
  audit_kind TEXT NOT NULL DEFAULT 'health',
  findings_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(findings_json)),
  metrics_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metrics_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS crm_contacts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  company_name TEXT,
  lifecycle_stage TEXT NOT NULL DEFAULT 'lead' CHECK(lifecycle_stage IN ('lead','qualified','customer','inactive','blocked')),
  custom_fields_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(custom_fields_json)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_tenant_stage
  ON crm_contacts(tenant_id,lifecycle_stage,updated_at DESC);
CREATE TABLE IF NOT EXISTS company_invoices (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  contact_id TEXT,
  invoice_number TEXT NOT NULL,
  currency TEXT NOT NULL CHECK(currency IN ('EGP','USD')),
  subtotal_minor INTEGER NOT NULL CHECK(subtotal_minor >= 0),
  tax_minor INTEGER NOT NULL DEFAULT 0 CHECK(tax_minor >= 0),
  total_minor INTEGER NOT NULL CHECK(total_minor >= 0),
  invoice_state TEXT NOT NULL DEFAULT 'draft' CHECK(invoice_state IN ('draft','issued','partially_paid','paid','void','overdue')),
  due_at TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,invoice_number),
  FOREIGN KEY(tenant_id,contact_id) REFERENCES crm_contacts(tenant_id,id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS company_expenses (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor >= 0),
  currency TEXT NOT NULL CHECK(currency IN ('EGP','USD')),
  expense_state TEXT NOT NULL DEFAULT 'recorded' CHECK(expense_state IN ('recorded','pending_review','approved','rejected','reimbursed')),
  receipt_asset_ref TEXT,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_company_expenses_tenant_date
  ON company_expenses(tenant_id,created_at DESC);

CREATE TABLE IF NOT EXISTS automation_flows (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_spec_json TEXT NOT NULL CHECK(json_valid(trigger_spec_json)),
  graph_json TEXT NOT NULL CHECK(json_valid(graph_json)),
  flow_version INTEGER NOT NULL DEFAULT 1 CHECK(flow_version > 0),
  flow_state TEXT NOT NULL DEFAULT 'draft' CHECK(flow_state IN ('draft','active','paused','archived')),
  approval_policy_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(approval_policy_json)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);
CREATE TABLE IF NOT EXISTS browser_tasks (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  requested_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  target_url TEXT NOT NULL,
  task_intent TEXT NOT NULL,
  browser_mode TEXT NOT NULL DEFAULT 'public_read' CHECK(browser_mode IN ('public_read','authenticated_user_session','sandbox_interaction')),
  task_state TEXT NOT NULL DEFAULT 'queued' CHECK(task_state IN ('queued','running','approval_required','succeeded','failed','blocked','cancelled')),
  policy_decision_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(policy_decision_json)),
  evidence_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(evidence_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_browser_tasks_queue
  ON browser_tasks(tenant_id,task_state,created_at);
CREATE TABLE IF NOT EXISTS manager_action_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  manager_id TEXT REFERENCES ai_managers(id) ON DELETE SET NULL,
  task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  action_key TEXT NOT NULL,
  action_state TEXT NOT NULL CHECK(action_state IN ('proposed','approved','rejected','started','succeeded','failed','blocked')),
  input_summary TEXT NOT NULL DEFAULT '',
  result_summary TEXT NOT NULL DEFAULT '',
  evidence_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(evidence_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_manager_action_events_timeline
  ON manager_action_events(tenant_id,manager_id,created_at DESC);

-- Tenant consistency guards. D1 has no native row-level security; these triggers
-- are defense in depth. Every API query must still bind tenant_id from the session.
CREATE TRIGGER IF NOT EXISTS trg_employee_memories_tenant_insert BEFORE INSERT ON employee_memories
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_tenant_mismatch') END;
 SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'employee_memory_actor_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_memories_tenant_update BEFORE UPDATE ON employee_memories
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_memory_events_tenant_insert BEFORE INSERT ON employee_memory_events
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_tenant_mismatch') END;
 SELECT CASE WHEN NEW.actor_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.actor_user_id) THEN RAISE(ABORT,'employee_memory_event_actor_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_evaluations_tenant_insert BEFORE INSERT ON employee_evaluations
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_evaluation_tenant_mismatch') END;
 SELECT CASE WHEN NEW.evaluator_agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.evaluator_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_evaluator_tenant_mismatch') END;
 SELECT CASE WHEN NEW.evaluator_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.evaluator_user_id) THEN RAISE(ABORT,'employee_evaluator_user_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_agent_team_members_tenant_insert BEFORE INSERT ON agent_team_members
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_team_member_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_tool_connections_owner_scope BEFORE INSERT ON tenant_tool_connections
WHEN NEW.owner_user_id IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.owner_user_id) THEN RAISE(ABORT,'tool_connection_owner_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_tool_grants_tenant_insert BEFORE INSERT ON employee_tool_grants
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_tool_grant_agent_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM tenant_tool_connections WHERE id=NEW.connection_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_tool_grant_connection_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_generated_apps_tenant_insert BEFORE INSERT ON generated_apps
BEGIN
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'generated_app_project_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_app_versions_tenant_insert BEFORE INSERT ON app_versions
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM generated_apps WHERE id=NEW.app_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'app_version_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_deployments_tenant_insert BEFORE INSERT ON deployments
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM generated_apps WHERE id=NEW.app_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_app_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM app_versions WHERE id=NEW.app_version_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_version_tenant_mismatch') END;
 SELECT CASE WHEN NEW.approval_id IS NOT NULL AND (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_approval_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_social_channels_connection_tenant_insert BEFORE INSERT ON social_channels
WHEN NEW.connection_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM tenant_tool_connections WHERE id=NEW.connection_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'social_channel_connection_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_scheduled_posts_tenant_insert BEFORE INSERT ON scheduled_posts
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM social_channels WHERE id=NEW.social_channel_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_channel_tenant_mismatch') END;
 SELECT CASE WHEN NEW.video_project_id IS NOT NULL AND (SELECT tenant_id FROM video_projects WHERE id=NEW.video_project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_video_tenant_mismatch') END;
 SELECT CASE WHEN NEW.approval_id IS NOT NULL AND (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_approval_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_channel_audits_tenant_insert BEFORE INSERT ON channel_audits
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM social_channels WHERE id=NEW.social_channel_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'channel_audit_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_automation_flow_actor_insert BEFORE INSERT ON automation_flows
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'automation_flow_actor_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_manager_action_events_tenant_insert BEFORE INSERT ON manager_action_events
BEGIN
 SELECT CASE WHEN NEW.manager_id IS NOT NULL AND (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager_action_manager_tenant_mismatch') END;
 SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager_action_task_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_company_invoice_contact_tenant_update BEFORE UPDATE ON company_invoices
WHEN NEW.contact_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM crm_contacts WHERE id=NEW.contact_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'invoice_contact_tenant_mismatch') END;
END;


-- Remaining domains from the agreed core schema. Financial settlement remains
-- represented by the existing treasury journal/payout tables and verified events.
CREATE TABLE IF NOT EXISTS usage_meter_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  principal_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  employee_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
  provider_key TEXT NOT NULL,
  model_key TEXT,
  usage_kind TEXT NOT NULL CHECK(usage_kind IN ('input_tokens','output_tokens','image','audio_seconds','video_seconds','tool_call','storage_bytes','other')),
  quantity REAL NOT NULL CHECK(quantity >= 0),
  estimated_cost_minor INTEGER NOT NULL DEFAULT 0 CHECK(estimated_cost_minor >= 0),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK(currency IN ('USD','EGP')),
  provider_request_ref TEXT,
  idempotency_key TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json)),
  occurred_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_usage_meter_tenant_time
  ON usage_meter_events(tenant_id,occurred_at DESC);
CREATE TABLE IF NOT EXISTS model_provider_configs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  provider_key TEXT NOT NULL,
  model_key TEXT NOT NULL,
  credential_secret_ref TEXT,
  capability_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(capability_json)),
  privacy_tier TEXT NOT NULL DEFAULT 'standard' CHECK(privacy_tier IN ('standard','restricted','local_only')),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  priority INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,provider_key,model_key)
);
CREATE INDEX IF NOT EXISTS idx_model_provider_routing
  ON model_provider_configs(tenant_id,enabled,priority,provider_key);
CREATE TABLE IF NOT EXISTS referrals_affiliates (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL UNIQUE,
  commission_basis_points INTEGER NOT NULL DEFAULT 0 CHECK(commission_basis_points BETWEEN 0 AND 10000),
  referral_state TEXT NOT NULL DEFAULT 'active' CHECK(referral_state IN ('active','paused','closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);
CREATE TABLE IF NOT EXISTS marketplace_listings (
  id TEXT PRIMARY KEY,
  seller_tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  listing_title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  pricing_model TEXT NOT NULL CHECK(pricing_model IN ('one_time','subscription','rental')),
  price_minor INTEGER NOT NULL CHECK(price_minor >= 0),
  currency TEXT NOT NULL CHECK(currency IN ('EGP','USD')),
  listing_state TEXT NOT NULL DEFAULT 'draft' CHECK(listing_state IN ('draft','review','published','paused','removed')),
  quality_evidence_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(quality_evidence_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(seller_tenant_id,id)
);
CREATE INDEX IF NOT EXISTS idx_marketplace_listing_discovery
  ON marketplace_listings(listing_state,pricing_model,currency,created_at DESC);
CREATE TABLE IF NOT EXISTS marketplace_orders (
  id TEXT PRIMARY KEY,
  buyer_tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  seller_tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE RESTRICT,
  buyer_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  order_state TEXT NOT NULL DEFAULT 'created' CHECK(order_state IN ('created','payment_pending','paid','fulfilled','cancelled','refunded','disputed')),
  total_minor INTEGER NOT NULL CHECK(total_minor >= 0),
  currency TEXT NOT NULL CHECK(currency IN ('EGP','USD')),
  payment_event_ref TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_marketplace_orders_buyer
  ON marketplace_orders(buyer_tenant_id,order_state,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_orders_seller
  ON marketplace_orders(seller_tenant_id,order_state,created_at DESC);
CREATE TABLE IF NOT EXISTS system_alerts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT REFERENCES tenants(id) ON DELETE CASCADE,
  alert_scope TEXT NOT NULL DEFAULT 'tenant' CHECK(alert_scope IN ('platform','tenant','project','employee')),
  severity TEXT NOT NULL CHECK(severity IN ('info','warning','error','critical')),
  alert_key TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  resource_type TEXT,
  resource_id TEXT,
  alert_state TEXT NOT NULL DEFAULT 'open' CHECK(alert_state IN ('open','acknowledged','resolved','suppressed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_system_alerts_scope_state
  ON system_alerts(tenant_id,alert_state,severity,created_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_usage_meter_actor_insert BEFORE INSERT ON usage_meter_events
BEGIN
 SELECT CASE WHEN NEW.principal_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.principal_user_id) THEN RAISE(ABORT,'usage_meter_user_tenant_mismatch') END;
 SELECT CASE WHEN NEW.employee_agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'usage_meter_agent_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_model_provider_config_tenant_insert BEFORE INSERT ON model_provider_configs
WHEN NEW.enabled=1
BEGIN
 SELECT CASE WHEN NEW.credential_secret_ref IS NULL THEN RAISE(ABORT,'enabled_model_provider_requires_secret_reference') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_referral_owner_tenant_insert BEFORE INSERT ON referrals_affiliates
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.owner_user_id) THEN RAISE(ABORT,'referral_owner_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_marketplace_listing_employee_tenant_insert BEFORE INSERT ON marketplace_listings
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.seller_tenant_id THEN RAISE(ABORT,'marketplace_employee_seller_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_marketplace_order_parties_insert BEFORE INSERT ON marketplace_orders
BEGIN
 SELECT CASE WHEN (SELECT seller_tenant_id FROM marketplace_listings WHERE id=NEW.listing_id) IS NOT NEW.seller_tenant_id THEN RAISE(ABORT,'marketplace_order_seller_mismatch') END;
 SELECT CASE WHEN NEW.buyer_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.buyer_tenant_id AND user_id=NEW.buyer_user_id) THEN RAISE(ABORT,'marketplace_order_buyer_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_marketplace_order_parties_update BEFORE UPDATE ON marketplace_orders
BEGIN
 SELECT CASE WHEN (SELECT seller_tenant_id FROM marketplace_listings WHERE id=NEW.listing_id) IS NOT NEW.seller_tenant_id THEN RAISE(ABORT,'marketplace_order_seller_mismatch') END;
 SELECT CASE WHEN NEW.buyer_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.buyer_tenant_id AND user_id=NEW.buyer_user_id) THEN RAISE(ABORT,'marketplace_order_buyer_mismatch') END;
END;


CREATE TRIGGER IF NOT EXISTS trg_user_role_binding_membership_insert BEFORE INSERT ON user_role_bindings
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.user_id) THEN RAISE(ABORT,'user_role_binding_membership_mismatch') END;
 SELECT CASE WHEN NEW.granted_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.granted_by) THEN RAISE(ABORT,'user_role_binding_grantor_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_user_role_binding_membership_update BEFORE UPDATE ON user_role_bindings
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.user_id) THEN RAISE(ABORT,'user_role_binding_membership_mismatch') END;
 SELECT CASE WHEN NEW.granted_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.granted_by) THEN RAISE(ABORT,'user_role_binding_grantor_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_tool_connection_owner_update BEFORE UPDATE ON tenant_tool_connections
WHEN NEW.owner_user_id IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.owner_user_id) THEN RAISE(ABORT,'tool_connection_owner_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_tool_connection_verified_insert BEFORE INSERT ON tenant_tool_connections
WHEN NEW.connection_state IN ('connected','verified','limited') AND NEW.credential_secret_ref IS NULL
BEGIN
 SELECT RAISE(ABORT,'verified_tool_connection_requires_secret_reference');
END;
CREATE TRIGGER IF NOT EXISTS trg_tool_connection_verified_update BEFORE UPDATE ON tenant_tool_connections
WHEN NEW.connection_state IN ('connected','verified','limited') AND NEW.credential_secret_ref IS NULL
BEGIN
 SELECT RAISE(ABORT,'verified_tool_connection_requires_secret_reference');
END;
CREATE TRIGGER IF NOT EXISTS trg_brand_kit_actor_insert BEFORE INSERT ON brand_kits
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'brand_kit_actor_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_agent_workflow_team_insert BEFORE INSERT ON agent_workflows
WHEN NEW.team_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agent_teams WHERE id=NEW.team_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_workflow_team_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_agent_workflow_team_update BEFORE UPDATE ON agent_workflows
WHEN NEW.team_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agent_teams WHERE id=NEW.team_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_workflow_team_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_model_provider_config_tenant_update BEFORE UPDATE ON model_provider_configs
WHEN NEW.enabled=1
BEGIN
 SELECT CASE WHEN NEW.credential_secret_ref IS NULL THEN RAISE(ABORT,'enabled_model_provider_requires_secret_reference') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_referral_owner_tenant_update BEFORE UPDATE ON referrals_affiliates
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.owner_user_id) THEN RAISE(ABORT,'referral_owner_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_marketplace_listing_employee_tenant_update BEFORE UPDATE ON marketplace_listings
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.seller_tenant_id THEN RAISE(ABORT,'marketplace_employee_seller_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_video_project_brand_tenant_insert BEFORE INSERT ON video_projects
WHEN NEW.brand_kit_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM brand_kits WHERE id=NEW.brand_kit_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'video_project_brand_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_video_project_brand_tenant_update BEFORE UPDATE ON video_projects
WHEN NEW.brand_kit_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM brand_kits WHERE id=NEW.brand_kit_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'video_project_brand_tenant_mismatch') END;
END;

INSERT INTO schema_migrations(version,name)
SELECT 29,'unified_platform_domain_schema'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=29);


-- Seed the exact owner-supplied provider order as unverified catalog metadata.
-- No provider is connected, enabled, registered, or assumed free by this seed.
INSERT OR IGNORE INTO tool_catalog(provider_key,display_name,category,sort_order,integration_kind,pricing_state,enabled_globally)
VALUES
('gemini_nano_banana','Gemini / Nano Banana','image',1,'unverified','unknown',0),
('muse','Muse','image_build',2,'unverified','unknown',0),
('flux','FLUX','image',3,'unverified','unknown',0),
('viralio','Viralio','image',4,'unverified','unknown',0),
('leonardo','Leonardo','image',5,'unverified','unknown',0),
('ideogram','Ideogram','image_text',6,'unverified','unknown',0),
('chatgpt','ChatGPT','reasoning',7,'unverified','unknown',0),
('grok','Grok','reasoning',8,'unverified','unknown',0),
('canva','Canva','design',9,'unverified','unknown',0),
('figma','Figma','design',10,'unverified','unknown',0),
('krea','Krea','image_video',11,'unverified','unknown',0),
('flow','Flow','video',12,'unverified','unknown',0),
('heygen','HeyGen','video_avatar',13,'unverified','unknown',0),
('luma','Luma','video',14,'unverified','unknown',0),
('kling','Kling','video',15,'unverified','unknown',0),
('vidnoz','Vidnoz','video',16,'unverified','unknown',0),
('akool','Akool','video',17,'unverified','unknown',0),
('sync_so','sync.so','lipsync',18,'unverified','unknown',0),
('freelipsync','FreeLipSync','lipsync',19,'unverified','unknown',0),
('elevenlabs','ElevenLabs','speech',20,'unverified','unknown',0),
('gemini_tts','Gemini TTS','speech',21,'unverified','unknown',0),
('antigravity','Antigravity','coding',22,'unverified','unknown',0),
('claude','Claude','coding',23,'unverified','unknown',0),
('qwen','Qwen','reasoning',24,'unverified','unknown',0),
('deepseek','DeepSeek','coding',25,'unverified','unknown',0),
('perplexity','Perplexity','research',26,'unverified','unknown',0),
('notebooklm','NotebookLM','research',27,'unverified','unknown',0),
('n8n','n8n','automation',28,'unverified','unknown',0),
('clay','Clay','data',29,'unverified','unknown',0),
('pwabuilder','PWABuilder','pwa',30,'unverified','unknown',0),
('decompiler_com','decompiler.com','apk_analysis',31,'unverified','unknown',0),
('sentry','Sentry','monitoring',32,'unverified','unknown',0),
('codemagic','Codemagic','build',33,'unverified','unknown',0),
('diawi','Diawi','distribution',34,'unverified','unknown',0),
('appetize','Appetize','testing',35,'unverified','unknown',0),
('gofile','gofile','files',36,'unverified','unknown',0),
('apksigner','apksigner','signing',37,'unverified','unknown',0),
('instinct','Instinct','agent_runtime',38,'unverified','unknown',0),
('vidogrid','VidoGrid','video',39,'unverified','unknown',0),
('google_ai_studio','Google AI Studio','models',40,'unverified','unknown',0),
('github','GitHub','source_control',41,'unverified','unknown',0),
('apktool_m','Apktool M','android_tooling',42,'unverified','unknown',0),
('code_on_the_go','Code on the Go','mobile_coding',43,'unverified','unknown',0),
('shizuku','Shizuku','device_bridge',44,'unverified','unknown',0),
('markitdown','MarkItDown','conversion',45,'unverified','unknown',0),
('mcp','MCP','interoperability',46,'unverified','unknown',0);

-- Additional write-path tenant guards. API authorization remains mandatory.
CREATE TRIGGER IF NOT EXISTS trg_voice_sessions_tenant_insert BEFORE INSERT ON voice_sessions
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.user_id) THEN RAISE(ABORT,'voice_session_user_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_memories_event_link BEFORE INSERT ON employee_memory_events
WHEN NEW.memory_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM employee_memories WHERE id=NEW.memory_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_memory_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_tool_grants_tenant_update BEFORE UPDATE ON employee_tool_grants
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_tool_grant_agent_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM tenant_tool_connections WHERE id=NEW.connection_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_tool_grant_connection_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_generated_apps_tenant_update BEFORE UPDATE ON generated_apps
BEGIN
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'generated_app_project_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_app_versions_tenant_update BEFORE UPDATE ON app_versions
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM generated_apps WHERE id=NEW.app_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'app_version_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_deployments_tenant_update BEFORE UPDATE ON deployments
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM generated_apps WHERE id=NEW.app_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_app_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM app_versions WHERE id=NEW.app_version_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_version_tenant_mismatch') END;
 SELECT CASE WHEN NEW.approval_id IS NOT NULL AND (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_approval_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_social_channels_connection_tenant_update BEFORE UPDATE ON social_channels
WHEN NEW.connection_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM tenant_tool_connections WHERE id=NEW.connection_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'social_channel_connection_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_scheduled_posts_tenant_update BEFORE UPDATE ON scheduled_posts
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM social_channels WHERE id=NEW.social_channel_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_channel_tenant_mismatch') END;
 SELECT CASE WHEN NEW.video_project_id IS NOT NULL AND (SELECT tenant_id FROM video_projects WHERE id=NEW.video_project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_video_tenant_mismatch') END;
 SELECT CASE WHEN NEW.approval_id IS NOT NULL AND (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_approval_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_channel_audits_tenant_update BEFORE UPDATE ON channel_audits
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM social_channels WHERE id=NEW.social_channel_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'channel_audit_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_automation_flow_actor_update BEFORE UPDATE ON automation_flows
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'automation_flow_actor_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_browser_tasks_tenant_insert BEFORE INSERT ON browser_tasks
BEGIN
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'browser_task_project_tenant_mismatch') END;
 SELECT CASE WHEN NEW.requested_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.requested_by) THEN RAISE(ABORT,'browser_task_actor_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_browser_tasks_tenant_update BEFORE UPDATE ON browser_tasks
BEGIN
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'browser_task_project_tenant_mismatch') END;
 SELECT CASE WHEN NEW.requested_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.requested_by) THEN RAISE(ABORT,'browser_task_actor_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_company_expenses_actor_insert BEFORE INSERT ON company_expenses
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'company_expense_actor_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_company_invoices_actor_insert BEFORE INSERT ON company_invoices
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'company_invoice_actor_mismatch') END;
END;
