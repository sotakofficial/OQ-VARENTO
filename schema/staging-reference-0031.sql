-- OQ VARENTO local D1 reference schema

-- Source: Cloudflare D1 staging database oq-varento-staging.

-- Reference point: schema_migrations version 31 (p0_security_closure), verified 2026-12-26.

-- Schema only: no application rows or secrets are included.

-- This is NOT historical migration SQL for versions 0001-0015 and is NOT a migration baseline.

-- Used only to initialize disposable local D1 for PR #147 CI.

PRAGMA foreign_keys=OFF;



-- table: _cf_KV
CREATE TABLE _cf_KV (
        key TEXT PRIMARY KEY,
        value BLOB
      ) WITHOUT ROWID;

-- table: agent_job_events
CREATE TABLE agent_job_events (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 job_id TEXT NOT NULL REFERENCES agent_jobs(id) ON DELETE CASCADE,
 event_type TEXT NOT NULL, payload_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(payload_json)),
 actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: agent_jobs
CREATE TABLE agent_jobs (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','scheduled','running','succeeded','failed','cancelled')),
 priority INTEGER NOT NULL DEFAULT 3 CHECK(priority BETWEEN 1 AND 5),
 scheduled_at TEXT, next_attempt_at TEXT, lease_expires_at TEXT, worker_id TEXT,
 attempt_count INTEGER NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
 max_attempts INTEGER NOT NULL DEFAULT 3 CHECK(max_attempts BETWEEN 1 AND 10),
 last_error_code TEXT, created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(tenant_id,task_id)
);

-- table: agent_runs
CREATE TABLE agent_runs (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
      task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','succeeded','failed','cancelled')),
      input_json TEXT NOT NULL DEFAULT '{}',
      output_json TEXT,
      error_code TEXT,
      started_at TEXT,
      finished_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

-- table: agent_runtime_controls
CREATE TABLE agent_runtime_controls (
 tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
 kill_switch_enabled INTEGER NOT NULL DEFAULT 0 CHECK(kill_switch_enabled IN (0,1)),
 max_parallel_agents INTEGER NOT NULL DEFAULT 3 CHECK(max_parallel_agents BETWEEN 1 AND 20),
 daily_cost_limit_minor INTEGER NOT NULL DEFAULT 0 CHECK(daily_cost_limit_minor>=0),
 daily_cost_currency TEXT NOT NULL DEFAULT 'USD' CHECK(daily_cost_currency IN ('USD','EGP')),
 require_approval_for_external_actions INTEGER NOT NULL DEFAULT 1 CHECK(require_approval_for_external_actions IN (0,1)),
 updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
, billing_kill_lock_enabled INTEGER NOT NULL DEFAULT 1
  CHECK (billing_kill_lock_enabled IN (0,1)), billing_lock_reason TEXT NOT NULL DEFAULT 'default_deny');

-- table: agent_team_members
CREATE TABLE agent_team_members (
  tenant_id TEXT NOT NULL,
  team_id TEXT NOT NULL,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'specialist',
  sequence_no INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(tenant_id,team_id,employee_agent_id),
  FOREIGN KEY(tenant_id,team_id) REFERENCES agent_teams(tenant_id,id) ON DELETE CASCADE
);

-- table: agent_teams
CREATE TABLE agent_teams (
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

-- table: agent_workflows
CREATE TABLE agent_workflows (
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

-- table: agents
CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','active','paused','error')),
  configuration_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: ai_managers
CREATE TABLE ai_managers (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 display_name TEXT NOT NULL,
 internal_label TEXT,
 role_title TEXT NOT NULL DEFAULT 'مدير ذكاء اصطناعي',
 persona_json TEXT NOT NULL DEFAULT '{"tone":"professional","polite":true,"clear":true,"transparent_ai":true}',
 private_owner_notes TEXT,
 status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','active','paused','error')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(tenant_id, display_name)
);

-- table: ai_usage_daily
CREATE TABLE ai_usage_daily (usage_date TEXT PRIMARY KEY, reserved_neurons INTEGER NOT NULL DEFAULT 0 CHECK(reserved_neurons BETWEEN 0 AND 8000), request_count INTEGER NOT NULL DEFAULT 0 CHECK(request_count>=0), input_tokens INTEGER NOT NULL DEFAULT 0 CHECK(input_tokens>=0), output_tokens INTEGER NOT NULL DEFAULT 0 CHECK(output_tokens>=0), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: app_versions
CREATE TABLE app_versions (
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

-- table: approvals
CREATE TABLE approvals (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      requested_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      action_type TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','expired','cancelled')),
      decided_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      decision_note TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      decided_at TEXT
    , consumed_at TEXT);

-- table: audit_events
CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: audit_logs
CREATE TABLE audit_logs (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 event_type TEXT NOT NULL,
 resource_type TEXT NOT NULL,
 resource_id TEXT,
 details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: auth_sessions
CREATE TABLE auth_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    , tenant_id TEXT REFERENCES tenants(id), issuer TEXT NOT NULL DEFAULT '', audience TEXT NOT NULL DEFAULT '');

-- table: auth_trust_policies
CREATE TABLE auth_trust_policies (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_surface TEXT NOT NULL CHECK(session_surface IN ('personal','owner')),
  issuer TEXT NOT NULL CHECK(length(trim(issuer)) BETWEEN 1 AND 512),
  audience TEXT NOT NULL CHECK(length(trim(audience)) BETWEEN 1 AND 512),
  allowed_algorithms_json TEXT NOT NULL DEFAULT '["EdDSA","RS256"]' CHECK(json_valid(allowed_algorithms_json)),
  max_token_age_seconds INTEGER NOT NULL DEFAULT 900 CHECK(max_token_age_seconds BETWEEN 60 AND 3600),
  clock_skew_seconds INTEGER NOT NULL DEFAULT 60 CHECK(clock_skew_seconds BETWEEN 0 AND 300),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,session_surface),
  UNIQUE(tenant_id,id)
);

-- table: automation_flows
CREATE TABLE automation_flows (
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

-- table: billing_events
CREATE TABLE billing_events (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,provider TEXT NOT NULL,provider_event_ref TEXT NOT NULL,event_type TEXT NOT NULL,amount_minor INTEGER CHECK(amount_minor IS NULL OR amount_minor>=0),currency TEXT,status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','verified','rejected','refunded')),payload_hash TEXT,verified_at TEXT,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),UNIQUE(provider,provider_event_ref));

-- table: brand_kits
CREATE TABLE brand_kits (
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

-- table: browser_tasks
CREATE TABLE browser_tasks (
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

-- table: channel_audits
CREATE TABLE channel_audits (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  social_channel_id TEXT NOT NULL REFERENCES social_channels(id) ON DELETE CASCADE,
  audit_kind TEXT NOT NULL DEFAULT 'health',
  findings_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(findings_json)),
  metrics_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metrics_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: company_expenses
CREATE TABLE company_expenses (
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

-- table: company_invoices
CREATE TABLE company_invoices (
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

-- table: conversation_messages
CREATE TABLE conversation_messages (id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,role TEXT NOT NULL CHECK(role IN ('user','assistant','system')),content_text TEXT NOT NULL DEFAULT '',modality TEXT NOT NULL DEFAULT 'text' CHECK(modality IN ('text','image','file','audio','mixed')),attachments_json TEXT NOT NULL DEFAULT '[]',model TEXT,input_tokens INTEGER NOT NULL DEFAULT 0,output_tokens INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: conversations
CREATE TABLE conversations (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,title TEXT NOT NULL DEFAULT 'محادثة جديدة',status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived','deleted')),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),FOREIGN KEY(tenant_id,user_id) REFERENCES tenant_memberships(tenant_id,user_id) ON DELETE CASCADE);

-- table: crm_contacts
CREATE TABLE crm_contacts (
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

-- table: deployments
CREATE TABLE deployments (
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

-- table: employee_evaluations
CREATE TABLE employee_evaluations (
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

-- table: employee_memories
CREATE TABLE employee_memories (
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
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  UNIQUE(tenant_id,id)
);

-- table: employee_memory_events
CREATE TABLE employee_memory_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  memory_id TEXT,
  event_type TEXT NOT NULL CHECK(event_type IN ('created','read','corrected','expired','deleted','exported','consent_revoked')),
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json)),
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
, project_id TEXT REFERENCES projects(id) ON DELETE CASCADE);

-- table: employee_role_catalog
CREATE TABLE employee_role_catalog (
  employee_code TEXT PRIMARY KEY,
  role_key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  mandate TEXT NOT NULL,
  policy_json TEXT NOT NULL CHECK(json_valid(policy_json)),
  is_system INTEGER NOT NULL DEFAULT 1 CHECK(is_system IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: employee_tool_grants
CREATE TABLE employee_tool_grants (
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

-- table: feature_flags
CREATE TABLE feature_flags (
  key TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  mode TEXT NOT NULL DEFAULT 'preview' CHECK (mode IN ('preview','active','disabled')),
  notes TEXT
);

-- table: feature_usage
CREATE TABLE feature_usage (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,feature_key TEXT NOT NULL,period_start TEXT NOT NULL,period_end TEXT,units_used INTEGER NOT NULL DEFAULT 0 CHECK(units_used>=0),updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),UNIQUE(tenant_id,feature_key,period_start));

-- table: generated_apps
CREATE TABLE generated_apps (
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

-- table: login_attempts
CREATE TABLE login_attempts (id TEXT PRIMARY KEY, ip_hash TEXT NOT NULL, attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), success INTEGER NOT NULL DEFAULT 0 CHECK(success IN (0,1)));

-- table: manager_action_events
CREATE TABLE manager_action_events (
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

-- table: manager_assignments
CREATE TABLE manager_assignments (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 manager_id TEXT NOT NULL REFERENCES ai_managers(id) ON DELETE CASCADE,
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
 employee_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
 assignment_type TEXT NOT NULL DEFAULT 'delegate' CHECK(assignment_type IN ('delegate','review','coordinate')),
 instructions TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','blocked','done','failed','cancelled')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: manager_delegations
CREATE TABLE manager_delegations (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 from_manager_id TEXT NOT NULL REFERENCES ai_managers(id) ON DELETE CASCADE,
 to_manager_id TEXT NOT NULL REFERENCES ai_managers(id) ON DELETE CASCADE,
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 shared_context_json TEXT NOT NULL DEFAULT '{}',
 shared_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 CHECK(from_manager_id <> to_manager_id)
);

-- table: manager_private_context
CREATE TABLE manager_private_context (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 manager_id TEXT NOT NULL REFERENCES ai_managers(id) ON DELETE CASCADE,
 project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
 context_type TEXT NOT NULL CHECK(context_type IN ('checkpoint','decision','note','project_map','handoff')),
 content_json TEXT NOT NULL,
 visibility TEXT NOT NULL DEFAULT 'manager_only' CHECK(visibility IN ('manager_only','owner_only','explicit_share')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: manager_project_access
CREATE TABLE manager_project_access (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 manager_id TEXT NOT NULL REFERENCES ai_managers(id) ON DELETE CASCADE,
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 granted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 access_level TEXT NOT NULL DEFAULT 'work' CHECK(access_level IN ('read','work','manage')),
 granted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 revoked_at TEXT,
 UNIQUE(manager_id, project_id)
);

-- table: marketplace_listings
CREATE TABLE marketplace_listings (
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

-- table: marketplace_orders
CREATE TABLE marketplace_orders (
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

-- table: model_provider_configs
CREATE TABLE model_provider_configs (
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

-- table: output_branding_rules
CREATE TABLE output_branding_rules (id TEXT PRIMARY KEY,output_scope TEXT NOT NULL UNIQUE CHECK(output_scope IN ('customer_deliverable','owner_personal','owner_channel')),free_policy TEXT NOT NULL CHECK(free_policy IN ('mandatory','optional','none')),paid_policy TEXT NOT NULL CHECK(paid_policy IN ('mandatory','optional','none')),notes TEXT);

-- table: owner_assistant_conversations
CREATE TABLE owner_assistant_conversations (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'محادثة جديدة',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(id,tenant_id,owner_user_id)
);

-- table: owner_assistant_messages
CREATE TABLE owner_assistant_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')),
  content_text TEXT NOT NULL CHECK(length(content_text) BETWEEN 1 AND 12000),
  model TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0 CHECK(input_tokens>=0),
  output_tokens INTEGER NOT NULL DEFAULT 0 CHECK(output_tokens>=0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY(conversation_id,tenant_id,owner_user_id)
    REFERENCES owner_assistant_conversations(id,tenant_id,owner_user_id) ON DELETE CASCADE
);

-- table: owner_bootstrap_tokens
CREATE TABLE owner_bootstrap_tokens (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: owner_directives
CREATE TABLE owner_directives (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, directive_text TEXT NOT NULL CHECK(length(directive_text) BETWEEN 5 AND 4000), scope TEXT NOT NULL DEFAULT 'all_staff' CHECK(scope IN ('all_staff','all_managers','all_agents')), priority INTEGER NOT NULL DEFAULT 100 CHECK(priority BETWEEN 1 AND 1000), status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')), created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), revoked_at TEXT, revoked_by TEXT REFERENCES users(id), UNIQUE(id,tenant_id));

-- table: owner_mfa_credentials
CREATE TABLE owner_mfa_credentials (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 credential_type TEXT NOT NULL CHECK(credential_type IN ('totp','webauthn')),
 credential_id TEXT, totp_secret_ciphertext TEXT, public_key_jwk TEXT,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), last_used_counter INTEGER,
 UNIQUE(tenant_id,user_id,credential_type,credential_id)
);

-- table: owner_step_up_sessions
CREATE TABLE owner_step_up_sessions (
 id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,token_hash TEXT NOT NULL,
 expires_at TEXT NOT NULL,revoked_at TEXT,created_at TEXT NOT NULL,
 UNIQUE(tenant_id,user_id,token_hash)
);

-- table: owner_webauthn_challenges
CREATE TABLE owner_webauthn_challenges (
 id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,token_hash TEXT NOT NULL,
 challenge TEXT NOT NULL,expires_at TEXT NOT NULL,used_at TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: password_reset_codes
CREATE TABLE password_reset_codes (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,code_hash TEXT NOT NULL,expires_at TEXT NOT NULL,used_at TEXT,attempts INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: pending_registrations
CREATE TABLE pending_registrations (id TEXT PRIMARY KEY,email TEXT NOT NULL COLLATE NOCASE UNIQUE,display_name TEXT NOT NULL,password_hash TEXT NOT NULL,verification_hash TEXT NOT NULL,expires_at TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 8),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: plan_entitlements
CREATE TABLE plan_entitlements (id TEXT PRIMARY KEY,plan_id TEXT NOT NULL REFERENCES subscription_plans(id) ON DELETE CASCADE,feature_key TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),included_units INTEGER CHECK(included_units IS NULL OR included_units>=0),unit_period TEXT CHECK(unit_period IS NULL OR unit_period IN ('day','month','year','lifetime')),config_json TEXT NOT NULL DEFAULT '{}',UNIQUE(plan_id,feature_key));

-- table: project_environments
CREATE TABLE project_environments (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      environment TEXT NOT NULL CHECK(environment IN ('development','staging','production')),
      status TEXT NOT NULL DEFAULT 'provisioning' CHECK(status IN ('provisioning','ready','degraded','disabled')),
      config_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      UNIQUE(project_id,environment)
    );

-- table: project_repository_connections
CREATE TABLE project_repository_connections (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 repository_owner TEXT NOT NULL CHECK(length(repository_owner) BETWEEN 1 AND 100),
 repository_name TEXT NOT NULL CHECK(length(repository_name) BETWEEN 1 AND 100),
 base_branch TEXT NOT NULL DEFAULT 'main' CHECK(length(base_branch) BETWEEN 1 AND 100),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(tenant_id,project_id),
 UNIQUE(tenant_id,repository_owner,repository_name)
);

-- table: project_workspaces
CREATE TABLE project_workspaces (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 workspace_type TEXT NOT NULL CHECK(workspace_type IN ('repository','cloud_workspace','folder','documentation','deployment','other')),
 location_uri TEXT NOT NULL,
 label TEXT NOT NULL,
 description TEXT,
 is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
 metadata_json TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(tenant_id, project_id, workspace_type, location_uri)
);

-- table: projects
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','archived')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: referrals_affiliates
CREATE TABLE referrals_affiliates (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL UNIQUE,
  commission_basis_points INTEGER NOT NULL DEFAULT 0 CHECK(commission_basis_points BETWEEN 0 AND 10000),
  referral_state TEXT NOT NULL DEFAULT 'active' CHECK(referral_state IN ('active','paused','closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);

-- table: repository_signed_approvals
CREATE TABLE repository_signed_approvals (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  approval_id TEXT NOT NULL REFERENCES approvals(id) ON DELETE RESTRICT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  repository_owner TEXT NOT NULL CHECK(length(repository_owner) BETWEEN 1 AND 100),
  repository_name TEXT NOT NULL CHECK(length(repository_name) BETWEEN 1 AND 100),
  branch_name TEXT NOT NULL CHECK(length(branch_name) BETWEEN 1 AND 255),
  commit_sha TEXT NOT NULL CHECK(length(commit_sha) BETWEEN 40 AND 64 AND commit_sha NOT GLOB '*[^0-9a-fA-F]*'),
  tests_manifest_sha256 TEXT NOT NULL CHECK(length(tests_manifest_sha256)=64 AND tests_manifest_sha256 NOT GLOB '*[^0-9a-fA-F]*'),
  payload_sha256 TEXT NOT NULL CHECK(length(payload_sha256)=64 AND payload_sha256 NOT GLOB '*[^0-9a-fA-F]*'),
  signature_algorithm TEXT NOT NULL DEFAULT 'HMAC-SHA256' CHECK(signature_algorithm='HMAC-SHA256'),
  signature_b64 TEXT NOT NULL CHECK(length(signature_b64) BETWEEN 40 AND 512),
  signing_key_version TEXT NOT NULL CHECK(length(signing_key_version) BETWEEN 1 AND 80),
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), nonce TEXT NOT NULL DEFAULT '', used_at TEXT, repo_url TEXT,
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,approval_id)
);

-- table: scheduled_posts
CREATE TABLE scheduled_posts (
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

-- table: schema_migrations
CREATE TABLE schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

-- table: seo_indexing_jobs
CREATE TABLE seo_indexing_jobs (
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

-- table: social_channels
CREATE TABLE social_channels (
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

-- table: subscription_plans
CREATE TABLE subscription_plans (id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,audience TEXT NOT NULL CHECK(audience IN ('individual','creator','business','all')),status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','retired')),price_minor INTEGER CHECK(price_minor IS NULL OR price_minor>=0),currency TEXT,billing_interval TEXT CHECK(billing_interval IS NULL OR billing_interval IN ('monthly','yearly','custom')),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: subscriptions
CREATE TABLE subscriptions (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,plan_id TEXT NOT NULL REFERENCES subscription_plans(id),status TEXT NOT NULL DEFAULT 'pending_payment' CHECK(status IN ('pending_payment','trialing','active','past_due','cancelled','expired')),provider TEXT,provider_customer_ref TEXT,provider_subscription_ref TEXT,current_period_start TEXT,current_period_end TEXT,cancel_at_period_end INTEGER NOT NULL DEFAULT 0 CHECK(cancel_at_period_end IN (0,1)),activated_at TEXT,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: system_alerts
CREATE TABLE system_alerts (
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

-- table: system_settings
CREATE TABLE system_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

-- table: tasks
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','blocked','done','failed','cancelled')),
  priority INTEGER NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: tenant_memberships
CREATE TABLE tenant_memberships (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner','admin','member','viewer')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (tenant_id,user_id)
);

-- table: tenant_role_permissions
CREATE TABLE tenant_role_permissions (
  tenant_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  permission_key TEXT NOT NULL,
  effect TEXT NOT NULL DEFAULT 'allow' CHECK(effect IN ('allow','deny')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(tenant_id,role_id,permission_key),
  FOREIGN KEY(tenant_id,role_id) REFERENCES tenant_roles(tenant_id,id) ON DELETE CASCADE
);

-- table: tenant_roles
CREATE TABLE tenant_roles (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_system INTEGER NOT NULL DEFAULT 0 CHECK(is_system IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,role_key)
);

-- table: tenant_tool_connections
CREATE TABLE tenant_tool_connections (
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

-- table: tenants
CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tenant_type TEXT NOT NULL CHECK (tenant_type IN ('personal','organization')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: tool_catalog
CREATE TABLE tool_catalog (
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

-- table: treasury_accounts
CREATE TABLE treasury_accounts (id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,account_type TEXT NOT NULL CHECK(account_type IN ('asset','income','expense','liability','equity','reserve')),currency TEXT NOT NULL DEFAULT 'EGP',is_system INTEGER NOT NULL DEFAULT 1 CHECK(is_system IN (0,1)),active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: treasury_allocations
CREATE TABLE treasury_allocations (id TEXT PRIMARY KEY,revenue_source TEXT NOT NULL REFERENCES treasury_revenue_sources(code),destination_account_id TEXT NOT NULL REFERENCES treasury_accounts(id),percentage_basis_points INTEGER NOT NULL CHECK(percentage_basis_points BETWEEN 0 AND 10000),priority INTEGER NOT NULL DEFAULT 100,active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),UNIQUE(revenue_source,destination_account_id));

-- table: treasury_audit_log
CREATE TABLE treasury_audit_log (id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,resource_type TEXT NOT NULL,resource_id TEXT,details_json TEXT NOT NULL DEFAULT '{}',created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: treasury_journal_lines
CREATE TABLE treasury_journal_lines (id TEXT PRIMARY KEY,journal_id TEXT NOT NULL REFERENCES treasury_journals(id) ON DELETE RESTRICT,account_id TEXT NOT NULL REFERENCES treasury_accounts(id) ON DELETE RESTRICT,direction TEXT NOT NULL CHECK(direction IN ('debit','credit')),amount_minor INTEGER NOT NULL CHECK(amount_minor>0),memo TEXT,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: treasury_journals
CREATE TABLE treasury_journals (id TEXT PRIMARY KEY,reference TEXT NOT NULL UNIQUE,entry_type TEXT NOT NULL CHECK(entry_type IN ('revenue','expense','refund','fee','transfer','adjustment','allocation')),source_category TEXT,source_detail TEXT,description TEXT NOT NULL,currency TEXT NOT NULL DEFAULT 'EGP',status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','posted','voided','reversed')),external_reference TEXT,idempotency_key TEXT UNIQUE,created_by TEXT,verified_by TEXT,posted_at TEXT,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: treasury_payment_channels
CREATE TABLE treasury_payment_channels (id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,label TEXT NOT NULL,channel_type TEXT NOT NULL CHECK(channel_type IN ('card','bank_transfer','instant_transfer','mobile_wallet','cash_voucher','payment_link','international_gateway','other')),provider_name TEXT,currencies_json TEXT NOT NULL DEFAULT '["EGP"]',countries_json TEXT NOT NULL DEFAULT '["EG"]',status TEXT NOT NULL DEFAULT 'unconfigured' CHECK(status IN ('unconfigured','testing','active','paused','unavailable')),supports_recurring INTEGER NOT NULL DEFAULT 0 CHECK(supports_recurring IN (0,1)),fee_model TEXT,setup_cost_minor INTEGER NOT NULL DEFAULT 0 CHECK(setup_cost_minor>=0),notes TEXT,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: treasury_payment_providers
CREATE TABLE treasury_payment_providers (id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,provider_name TEXT NOT NULL,provider_type TEXT NOT NULL CHECK(provider_type IN ('aggregator','bank','wallet_network','cash_network','manual_transfer','international')),status TEXT NOT NULL DEFAULT 'research' CHECK(status IN ('research','eligible_to_apply','sandbox','active','rejected','paused')),methods_json TEXT NOT NULL DEFAULT '[]',countries_json TEXT NOT NULL DEFAULT '["EG"]',currencies_json TEXT NOT NULL DEFAULT '["EGP"]',setup_fee_status TEXT NOT NULL DEFAULT 'unknown' CHECK(setup_fee_status IN ('unknown','none_confirmed','fee_applies')),recurring_support INTEGER NOT NULL DEFAULT 0 CHECK(recurring_support IN (0,1)),docs_url TEXT,notes TEXT,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: treasury_payouts
CREATE TABLE treasury_payouts (id TEXT PRIMARY KEY,journal_id TEXT REFERENCES treasury_journals(id) ON DELETE RESTRICT,payee_type TEXT NOT NULL CHECK(payee_type IN ('owner','vendor','contractor','refund','tax','other')),payee_reference TEXT,purpose TEXT NOT NULL,amount_minor INTEGER NOT NULL CHECK(amount_minor>0),currency TEXT NOT NULL DEFAULT 'EGP',status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','processing','paid','rejected','failed','cancelled')),requested_by TEXT,approved_by TEXT,payment_reference TEXT,requested_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),paid_at TEXT);

-- table: treasury_reconciliations
CREATE TABLE treasury_reconciliations (id TEXT PRIMARY KEY,channel_id TEXT REFERENCES treasury_payment_channels(id),period_start TEXT NOT NULL,period_end TEXT NOT NULL,currency TEXT NOT NULL,provider_total_minor INTEGER NOT NULL,ledger_total_minor INTEGER NOT NULL,difference_minor INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','matched','discrepancy','resolved')),notes TEXT,checked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: treasury_revenue_sources
CREATE TABLE treasury_revenue_sources (code TEXT PRIMARY KEY,label TEXT NOT NULL,description TEXT,active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: trend_items
CREATE TABLE trend_items (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      source TEXT NOT NULL,
      topic TEXT NOT NULL,
      summary TEXT,
      language TEXT,
      region TEXT,
      score REAL,
      source_url TEXT,
      observed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      metadata_json TEXT NOT NULL DEFAULT '{}'
    );

-- table: usage_meter_events
CREATE TABLE usage_meter_events (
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

-- table: user_conversation_messages
CREATE TABLE user_conversation_messages (
 id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,tenant_id TEXT NOT NULL,user_id TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('user','assistant','system')),
 content_text TEXT NOT NULL CHECK(length(content_text) BETWEEN 1 AND 16000),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 FOREIGN KEY(tenant_id,conversation_id,user_id) REFERENCES user_conversations(tenant_id,id,user_id) ON DELETE CASCADE
);

-- table: user_conversations
CREATE TABLE user_conversations (
 id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,title TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived','deleted')),
 project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(tenant_id,id,user_id)
);

-- table: user_personal_memories
CREATE TABLE user_personal_memories (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  memory_text TEXT NOT NULL CHECK(length(memory_text) BETWEEN 3 AND 1000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: user_personal_memory_events
CREATE TABLE user_personal_memory_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  memory_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK(event_type IN ('created','deleted')),
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: user_personal_task_events
CREATE TABLE user_personal_task_events (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 task_id TEXT NOT NULL REFERENCES user_personal_tasks(id) ON DELETE CASCADE,
 event_type TEXT NOT NULL CHECK(event_type IN ('created','status_changed')),
 payload_json TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: user_personal_tasks
CREATE TABLE user_personal_tasks (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 160),
 description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','completed','cancelled')),
 priority INTEGER NOT NULL DEFAULT 3 CHECK(priority BETWEEN 1 AND 5),
 due_at TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: user_role_bindings
CREATE TABLE user_role_bindings (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL,
  granted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(tenant_id,user_id,role_id),
  FOREIGN KEY(tenant_id,role_id) REFERENCES tenant_roles(tenant_id,id) ON DELETE CASCADE
);

-- table: users
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
, password_hash TEXT, email_verified_at TEXT, last_login_at TEXT);

-- table: video_projects
CREATE TABLE video_projects (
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

-- table: voice_sessions
CREATE TABLE voice_sessions (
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

-- table: wallet_ledger
CREATE TABLE wallet_ledger (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('credit','debit','hold','release')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  reference TEXT,
  status TEXT NOT NULL DEFAULT 'simulated' CHECK (status IN ('simulated','pending','settled','reversed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- index: idx_agent_job_events_timeline
CREATE INDEX idx_agent_job_events_timeline ON agent_job_events(tenant_id,job_id,created_at);

-- index: idx_agent_jobs_lease
CREATE INDEX idx_agent_jobs_lease ON agent_jobs(status,lease_expires_at);

-- index: idx_agent_jobs_queue
CREATE INDEX idx_agent_jobs_queue ON agent_jobs(tenant_id,status,priority DESC,next_attempt_at,created_at);

-- index: idx_agent_runs_tenant_status
CREATE INDEX idx_agent_runs_tenant_status ON agent_runs(tenant_id,status,created_at);

-- index: idx_agents_tenant
CREATE INDEX idx_agents_tenant ON agents(tenant_id);

-- index: idx_agents_tenant_status
CREATE INDEX idx_agents_tenant_status ON agents(tenant_id,status);

-- index: idx_ai_usage_updated
CREATE INDEX idx_ai_usage_updated ON ai_usage_daily(updated_at);

-- index: idx_approvals_repository_write_pending
CREATE INDEX idx_approvals_repository_write_pending ON approvals(tenant_id,action_type,resource_type,resource_id,status,consumed_at);

-- index: idx_approvals_tenant_status
CREATE INDEX idx_approvals_tenant_status ON approvals(tenant_id,status,created_at);

-- index: idx_audit_events_tenant_created
CREATE INDEX idx_audit_events_tenant_created ON audit_events(tenant_id,created_at);

-- index: idx_audit_logs_tenant_timeline
CREATE INDEX idx_audit_logs_tenant_timeline ON audit_logs(tenant_id,created_at DESC);

-- index: idx_audit_tenant_created
CREATE INDEX idx_audit_tenant_created ON audit_events(tenant_id,created_at);

-- index: idx_auth_sessions_expiry
CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);

-- index: idx_auth_sessions_tenant_user
CREATE INDEX idx_auth_sessions_tenant_user ON auth_sessions(tenant_id,user_id);

-- index: idx_auth_sessions_user
CREATE INDEX idx_auth_sessions_user ON auth_sessions(user_id);

-- index: idx_browser_tasks_queue
CREATE INDEX idx_browser_tasks_queue
  ON browser_tasks(tenant_id,task_state,created_at);

-- index: idx_company_expenses_tenant_date
CREATE INDEX idx_company_expenses_tenant_date
  ON company_expenses(tenant_id,created_at DESC);

-- index: idx_conversation_messages_timeline
CREATE INDEX idx_conversation_messages_timeline ON conversation_messages(conversation_id,created_at,id);

-- index: idx_conversations_user_updated
CREATE INDEX idx_conversations_user_updated ON conversations(tenant_id,user_id,status,updated_at DESC);

-- index: idx_crm_contacts_tenant_stage
CREATE INDEX idx_crm_contacts_tenant_stage
  ON crm_contacts(tenant_id,lifecycle_stage,updated_at DESC);

-- index: idx_deployments_tenant_environment
CREATE INDEX idx_deployments_tenant_environment
  ON deployments(tenant_id,environment,created_at DESC);

-- index: idx_employee_evaluations_agent
CREATE INDEX idx_employee_evaluations_agent
  ON employee_evaluations(tenant_id,employee_agent_id,created_at DESC);

-- index: idx_employee_memories_expiry
CREATE INDEX idx_employee_memories_expiry
  ON employee_memories(expires_at) WHERE expires_at IS NOT NULL;

-- index: idx_employee_memories_lookup
CREATE INDEX idx_employee_memories_lookup
  ON employee_memories(tenant_id,employee_agent_id,memory_tier,namespace_key,updated_at DESC);

-- index: idx_employee_memories_triple
CREATE INDEX idx_employee_memories_triple
 ON employee_memories(tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,updated_at DESC);

-- index: idx_employee_memory_events_timeline
CREATE INDEX idx_employee_memory_events_timeline
  ON employee_memory_events(tenant_id,employee_agent_id,created_at DESC);

-- index: idx_employee_memory_events_triple
CREATE INDEX idx_employee_memory_events_triple
 ON employee_memory_events(tenant_id,project_id,employee_agent_id,created_at DESC);

-- index: idx_env_tenant_project
CREATE INDEX idx_env_tenant_project ON project_environments(tenant_id,project_id);

-- index: idx_login_attempts_ip_time
CREATE INDEX idx_login_attempts_ip_time ON login_attempts(ip_hash,attempted_at);

-- index: idx_manager_access_scope
CREATE INDEX idx_manager_access_scope ON manager_project_access(tenant_id, manager_id, project_id, revoked_at);

-- index: idx_manager_action_events_timeline
CREATE INDEX idx_manager_action_events_timeline
  ON manager_action_events(tenant_id,manager_id,created_at DESC);

-- index: idx_manager_assignments_queue
CREATE INDEX idx_manager_assignments_queue ON manager_assignments(tenant_id, manager_id, status, created_at);

-- index: idx_manager_context_scope
CREATE INDEX idx_manager_context_scope ON manager_private_context(tenant_id, manager_id, project_id, visibility);

-- index: idx_manager_delegations_to
CREATE INDEX idx_manager_delegations_to ON manager_delegations(tenant_id, to_manager_id, status);

-- index: idx_marketplace_listing_discovery
CREATE INDEX idx_marketplace_listing_discovery
  ON marketplace_listings(listing_state,pricing_model,currency,created_at DESC);

-- index: idx_marketplace_orders_buyer
CREATE INDEX idx_marketplace_orders_buyer
  ON marketplace_orders(buyer_tenant_id,order_state,created_at DESC);

-- index: idx_marketplace_orders_seller
CREATE INDEX idx_marketplace_orders_seller
  ON marketplace_orders(seller_tenant_id,order_state,created_at DESC);

-- index: idx_memberships_user
CREATE INDEX idx_memberships_user ON tenant_memberships(user_id);

-- index: idx_memberships_user_tenant
CREATE INDEX idx_memberships_user_tenant ON tenant_memberships(user_id,tenant_id);

-- index: idx_model_provider_routing
CREATE INDEX idx_model_provider_routing
  ON model_provider_configs(tenant_id,enabled,priority,provider_key);

-- index: idx_owner_assistant_conversations_owner
CREATE INDEX idx_owner_assistant_conversations_owner
  ON owner_assistant_conversations(tenant_id,owner_user_id,updated_at DESC);

-- index: idx_owner_assistant_messages_timeline
CREATE INDEX idx_owner_assistant_messages_timeline
  ON owner_assistant_messages(conversation_id,created_at);

-- index: idx_owner_directives_active
CREATE INDEX idx_owner_directives_active ON owner_directives(tenant_id,status,priority,created_at);

-- index: idx_owner_mfa_totp_unique
CREATE UNIQUE INDEX idx_owner_mfa_totp_unique
 ON owner_mfa_credentials(tenant_id,user_id) WHERE credential_type='totp';

-- index: idx_owner_mfa_webauthn_unique
CREATE UNIQUE INDEX idx_owner_mfa_webauthn_unique
 ON owner_mfa_credentials(tenant_id,user_id,credential_id) WHERE credential_type='webauthn';

-- index: idx_owner_webauthn_challenge
CREATE INDEX idx_owner_webauthn_challenge
 ON owner_webauthn_challenges(tenant_id,user_id,token_hash,expires_at,used_at);

-- index: idx_password_reset_user_created
CREATE INDEX idx_password_reset_user_created ON password_reset_codes(user_id,created_at DESC);

-- index: idx_pending_registrations_expiry
CREATE INDEX idx_pending_registrations_expiry ON pending_registrations(expires_at);

-- index: idx_project_repository_connections_enabled
CREATE INDEX idx_project_repository_connections_enabled
 ON project_repository_connections(tenant_id,enabled,project_id);

-- index: idx_project_workspaces_project
CREATE INDEX idx_project_workspaces_project ON project_workspaces(tenant_id, project_id);

-- index: idx_projects_tenant
CREATE INDEX idx_projects_tenant ON projects(tenant_id);

-- index: idx_repository_signed_approval_nonce
CREATE UNIQUE INDEX idx_repository_signed_approval_nonce
 ON repository_signed_approvals(tenant_id,nonce) WHERE nonce<>'';

-- index: idx_repository_signed_approvals_pending
CREATE INDEX idx_repository_signed_approvals_pending
  ON repository_signed_approvals(tenant_id,project_id,expires_at,consumed_at);

-- index: idx_scheduled_posts_queue
CREATE INDEX idx_scheduled_posts_queue
  ON scheduled_posts(tenant_id,post_state,scheduled_for);

-- index: idx_seo_jobs_queue
CREATE INDEX idx_seo_jobs_queue
  ON seo_indexing_jobs(tenant_id,job_state,created_at);

-- index: idx_sessions_user_expiry
CREATE INDEX idx_sessions_user_expiry ON auth_sessions(user_id,expires_at);

-- index: idx_subscriptions_tenant_status
CREATE INDEX idx_subscriptions_tenant_status ON subscriptions(tenant_id,status);

-- index: idx_system_alerts_scope_state
CREATE INDEX idx_system_alerts_scope_state
  ON system_alerts(tenant_id,alert_state,severity,created_at DESC);

-- index: idx_tasks_tenant_status
CREATE INDEX idx_tasks_tenant_status ON tasks(tenant_id,status);

-- index: idx_tasks_tenant_status_priority
CREATE INDEX idx_tasks_tenant_status_priority ON tasks(tenant_id,status,priority);

-- index: idx_tenant_single_owner
CREATE UNIQUE INDEX idx_tenant_single_owner ON tenant_memberships(tenant_id) WHERE role='owner';

-- index: idx_tool_connections_tenant_state
CREATE INDEX idx_tool_connections_tenant_state
  ON tenant_tool_connections(tenant_id,connection_state,provider_key);

-- index: idx_treasury_journals_source
CREATE INDEX idx_treasury_journals_source ON treasury_journals(source_category,status,created_at);

-- index: idx_treasury_lines_account
CREATE INDEX idx_treasury_lines_account ON treasury_journal_lines(account_id,created_at);

-- index: idx_trend_items_tenant_time
CREATE INDEX idx_trend_items_tenant_time ON trend_items(tenant_id,observed_at);

-- index: idx_trends_tenant_observed
CREATE INDEX idx_trends_tenant_observed ON trend_items(tenant_id,observed_at);

-- index: idx_usage_meter_tenant_time
CREATE INDEX idx_usage_meter_tenant_time
  ON usage_meter_events(tenant_id,occurred_at DESC);

-- index: idx_user_conversation_messages_timeline
CREATE INDEX idx_user_conversation_messages_timeline ON user_conversation_messages(tenant_id,conversation_id,created_at);

-- index: idx_user_conversations_owner
CREATE INDEX idx_user_conversations_owner ON user_conversations(tenant_id,user_id,updated_at DESC);

-- index: idx_user_personal_memories_owner
CREATE INDEX idx_user_personal_memories_owner
  ON user_personal_memories(tenant_id,user_id,updated_at DESC);

-- index: idx_user_personal_memory_events_owner
CREATE INDEX idx_user_personal_memory_events_owner
  ON user_personal_memory_events(tenant_id,user_id,created_at DESC);

-- index: idx_user_personal_task_events_owner
CREATE INDEX idx_user_personal_task_events_owner ON user_personal_task_events(tenant_id,user_id,task_id,created_at DESC);

-- index: idx_user_personal_tasks_owner_status
CREATE INDEX idx_user_personal_tasks_owner_status ON user_personal_tasks(tenant_id,user_id,status,updated_at DESC);

-- index: idx_users_email_ci
CREATE UNIQUE INDEX idx_users_email_ci ON users(lower(email)) WHERE email IS NOT NULL;

-- index: idx_voice_sessions_owner
CREATE INDEX idx_voice_sessions_owner
  ON voice_sessions(tenant_id,user_id,started_at DESC);

-- index: idx_wallet_tenant_created
CREATE INDEX idx_wallet_tenant_created ON wallet_ledger(tenant_id,created_at);

-- trigger: trg_agent_job_events_scope_insert
CREATE TRIGGER trg_agent_job_events_scope_insert BEFORE INSERT ON agent_job_events BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agent_jobs WHERE id=NEW.job_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_job_event_tenant_mismatch') END;
 SELECT CASE WHEN NEW.actor_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.actor_user_id) THEN RAISE(ABORT,'agent_job_event_actor_tenant_mismatch') END;
END;

-- trigger: trg_agent_jobs_tenant_insert
CREATE TRIGGER trg_agent_jobs_tenant_insert BEFORE INSERT ON agent_jobs BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_job_task_tenant_mismatch') END;
 SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'agent_job_creator_tenant_mismatch') END;
END;

-- trigger: trg_agent_jobs_tenant_update
CREATE TRIGGER trg_agent_jobs_tenant_update BEFORE UPDATE ON agent_jobs BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_job_task_tenant_mismatch') END;
 SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'agent_job_creator_tenant_mismatch') END;
END;

-- trigger: trg_agent_runs_scope_insert
CREATE TRIGGER trg_agent_runs_scope_insert
BEFORE INSERT ON agent_runs
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent run agent tenant mismatch') END;
  SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent run task tenant mismatch') END;
END;

-- trigger: trg_agent_runs_scope_update
CREATE TRIGGER trg_agent_runs_scope_update
BEFORE UPDATE ON agent_runs
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent run agent tenant mismatch') END;
  SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent run task tenant mismatch') END;
END;

-- trigger: trg_agent_runs_tenant_insert
CREATE TRIGGER trg_agent_runs_tenant_insert BEFORE INSERT ON agent_runs BEGIN SELECT RAISE(ABORT,'tenant_mismatch_agent') WHERE NOT EXISTS(SELECT 1 FROM agents WHERE id=NEW.agent_id AND tenant_id=NEW.tenant_id); SELECT RAISE(ABORT,'tenant_mismatch_task') WHERE NEW.task_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tasks WHERE id=NEW.task_id AND tenant_id=NEW.tenant_id); END;

-- trigger: trg_agent_runs_tenant_update
CREATE TRIGGER trg_agent_runs_tenant_update BEFORE UPDATE OF tenant_id,agent_id,task_id ON agent_runs BEGIN SELECT RAISE(ABORT,'tenant_mismatch_agent') WHERE NOT EXISTS(SELECT 1 FROM agents WHERE id=NEW.agent_id AND tenant_id=NEW.tenant_id); SELECT RAISE(ABORT,'tenant_mismatch_task') WHERE NEW.task_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tasks WHERE id=NEW.task_id AND tenant_id=NEW.tenant_id); END;

-- trigger: trg_agent_runtime_controls_actor_scope
CREATE TRIGGER trg_agent_runtime_controls_actor_scope BEFORE UPDATE ON agent_runtime_controls WHEN NEW.updated_by IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.updated_by) THEN RAISE(ABORT,'agent_runtime_control_actor_tenant_mismatch') END;
END;

-- trigger: trg_agent_team_members_tenant_insert
CREATE TRIGGER trg_agent_team_members_tenant_insert BEFORE INSERT ON agent_team_members
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_team_member_tenant_mismatch') END;
END;

-- trigger: trg_agent_workflow_team_insert
CREATE TRIGGER trg_agent_workflow_team_insert BEFORE INSERT ON agent_workflows
WHEN NEW.team_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agent_teams WHERE id=NEW.team_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_workflow_team_tenant_mismatch') END;
END;

-- trigger: trg_agent_workflow_team_update
CREATE TRIGGER trg_agent_workflow_team_update BEFORE UPDATE ON agent_workflows
WHEN NEW.team_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agent_teams WHERE id=NEW.team_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'agent_workflow_team_tenant_mismatch') END;
END;

-- trigger: trg_ai_usage_neuron_ceiling
CREATE TRIGGER trg_ai_usage_neuron_ceiling BEFORE UPDATE OF reserved_neurons ON ai_usage_daily WHEN NEW.reserved_neurons>8000 BEGIN SELECT RAISE(ABORT,'daily_ai_free_budget_exceeded'); END;

-- trigger: trg_app_versions_tenant_insert
CREATE TRIGGER trg_app_versions_tenant_insert BEFORE INSERT ON app_versions
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM generated_apps WHERE id=NEW.app_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'app_version_tenant_mismatch') END;
END;

-- trigger: trg_app_versions_tenant_update
CREATE TRIGGER trg_app_versions_tenant_update BEFORE UPDATE ON app_versions
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM generated_apps WHERE id=NEW.app_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'app_version_tenant_mismatch') END;
END;

-- trigger: trg_approvals_actor_scope_insert
CREATE TRIGGER trg_approvals_actor_scope_insert
BEFORE INSERT ON approvals
BEGIN
  SELECT CASE WHEN NEW.requested_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.requested_by) THEN RAISE(ABORT,'approval requester tenant mismatch') END;
  SELECT CASE WHEN NEW.decided_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.decided_by) THEN RAISE(ABORT,'approval decider tenant mismatch') END;
END;

-- trigger: trg_approvals_actor_scope_update
CREATE TRIGGER trg_approvals_actor_scope_update
BEFORE UPDATE ON approvals
BEGIN
  SELECT CASE WHEN NEW.requested_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.requested_by) THEN RAISE(ABORT,'approval requester tenant mismatch') END;
  SELECT CASE WHEN NEW.decided_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.decided_by) THEN RAISE(ABORT,'approval decider tenant mismatch') END;
END;

-- trigger: trg_approvals_decider_membership
CREATE TRIGGER trg_approvals_decider_membership BEFORE UPDATE OF decided_by,status ON approvals WHEN NEW.decided_by IS NOT NULL BEGIN SELECT RAISE(ABORT,'decider_not_tenant_member') WHERE NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.decided_by); END;

-- trigger: trg_approvals_requester_membership
CREATE TRIGGER trg_approvals_requester_membership BEFORE INSERT ON approvals WHEN NEW.requested_by IS NOT NULL BEGIN SELECT RAISE(ABORT,'requester_not_tenant_member') WHERE NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.requested_by); END;

-- trigger: trg_audit_actor_membership
CREATE TRIGGER trg_audit_actor_membership BEFORE INSERT ON audit_events WHEN NEW.actor_user_id IS NOT NULL BEGIN SELECT RAISE(ABORT,'actor_not_tenant_member') WHERE NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.actor_user_id); END;

-- trigger: trg_audit_actor_membership_update
CREATE TRIGGER trg_audit_actor_membership_update BEFORE UPDATE OF actor_user_id,tenant_id ON audit_events WHEN NEW.actor_user_id IS NOT NULL BEGIN SELECT RAISE(ABORT,'actor_not_tenant_member') WHERE NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.actor_user_id); END;

-- trigger: trg_audit_events_actor_scope_insert
CREATE TRIGGER trg_audit_events_actor_scope_insert
BEFORE INSERT ON audit_events
WHEN NEW.actor_user_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.actor_user_id) THEN RAISE(ABORT,'audit actor tenant mismatch') END;
END;

-- trigger: trg_audit_events_actor_scope_update
CREATE TRIGGER trg_audit_events_actor_scope_update
BEFORE UPDATE ON audit_events
WHEN NEW.actor_user_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.actor_user_id) THEN RAISE(ABORT,'audit actor tenant mismatch') END;
END;

-- trigger: trg_auth_session_active_user
CREATE TRIGGER trg_auth_session_active_user BEFORE INSERT ON auth_sessions BEGIN SELECT RAISE(ABORT,'session_user_inactive') WHERE NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND status='active'); END;

-- trigger: trg_auth_session_update_active_user
CREATE TRIGGER trg_auth_session_update_active_user BEFORE UPDATE OF user_id,revoked_at,expires_at ON auth_sessions WHEN NEW.revoked_at IS NULL BEGIN SELECT RAISE(ABORT,'session_user_inactive') WHERE NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND status='active'); END;

-- trigger: trg_auth_trust_policy_actor_insert
CREATE TRIGGER trg_auth_trust_policy_actor_insert
BEFORE INSERT ON auth_trust_policies
WHEN NEW.created_by IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships
    WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by AND role IN ('owner','admin')
  ) THEN RAISE(ABORT,'auth_trust_policy_actor_forbidden') END;
END;

-- trigger: trg_auth_trust_policy_actor_update
CREATE TRIGGER trg_auth_trust_policy_actor_update
BEFORE UPDATE ON auth_trust_policies
WHEN NEW.created_by IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships
    WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by AND role IN ('owner','admin')
  ) THEN RAISE(ABORT,'auth_trust_policy_actor_forbidden') END;
END;

-- trigger: trg_automation_flow_actor_insert
CREATE TRIGGER trg_automation_flow_actor_insert BEFORE INSERT ON automation_flows
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'automation_flow_actor_mismatch') END;
END;

-- trigger: trg_automation_flow_actor_update
CREATE TRIGGER trg_automation_flow_actor_update BEFORE UPDATE ON automation_flows
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'automation_flow_actor_mismatch') END;
END;

-- trigger: trg_brand_kit_actor_insert
CREATE TRIGGER trg_brand_kit_actor_insert BEFORE INSERT ON brand_kits
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'brand_kit_actor_mismatch') END;
END;

-- trigger: trg_browser_tasks_tenant_insert
CREATE TRIGGER trg_browser_tasks_tenant_insert BEFORE INSERT ON browser_tasks
BEGIN
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'browser_task_project_tenant_mismatch') END;
 SELECT CASE WHEN NEW.requested_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.requested_by) THEN RAISE(ABORT,'browser_task_actor_tenant_mismatch') END;
END;

-- trigger: trg_browser_tasks_tenant_update
CREATE TRIGGER trg_browser_tasks_tenant_update BEFORE UPDATE ON browser_tasks
BEGIN
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'browser_task_project_tenant_mismatch') END;
 SELECT CASE WHEN NEW.requested_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.requested_by) THEN RAISE(ABORT,'browser_task_actor_tenant_mismatch') END;
END;

-- trigger: trg_channel_audits_tenant_insert
CREATE TRIGGER trg_channel_audits_tenant_insert BEFORE INSERT ON channel_audits
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM social_channels WHERE id=NEW.social_channel_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'channel_audit_tenant_mismatch') END;
END;

-- trigger: trg_channel_audits_tenant_update
CREATE TRIGGER trg_channel_audits_tenant_update BEFORE UPDATE ON channel_audits
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM social_channels WHERE id=NEW.social_channel_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'channel_audit_tenant_mismatch') END;
END;

-- trigger: trg_company_expenses_actor_insert
CREATE TRIGGER trg_company_expenses_actor_insert BEFORE INSERT ON company_expenses
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'company_expense_actor_mismatch') END;
END;

-- trigger: trg_company_invoice_contact_tenant_update
CREATE TRIGGER trg_company_invoice_contact_tenant_update BEFORE UPDATE ON company_invoices
WHEN NEW.contact_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM crm_contacts WHERE id=NEW.contact_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'invoice_contact_tenant_mismatch') END;
END;

-- trigger: trg_company_invoices_actor_insert
CREATE TRIGGER trg_company_invoices_actor_insert BEFORE INSERT ON company_invoices
WHEN NEW.created_by IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'company_invoice_actor_mismatch') END;
END;

-- trigger: trg_deployments_tenant_insert
CREATE TRIGGER trg_deployments_tenant_insert BEFORE INSERT ON deployments
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM generated_apps WHERE id=NEW.app_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_app_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM app_versions WHERE id=NEW.app_version_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_version_tenant_mismatch') END;
 SELECT CASE WHEN NEW.approval_id IS NOT NULL AND (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_approval_tenant_mismatch') END;
END;

-- trigger: trg_deployments_tenant_update
CREATE TRIGGER trg_deployments_tenant_update BEFORE UPDATE ON deployments
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM generated_apps WHERE id=NEW.app_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_app_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM app_versions WHERE id=NEW.app_version_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_version_tenant_mismatch') END;
 SELECT CASE WHEN NEW.approval_id IS NOT NULL AND (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'deployment_approval_tenant_mismatch') END;
END;

-- trigger: trg_employee_evaluations_tenant_insert
CREATE TRIGGER trg_employee_evaluations_tenant_insert BEFORE INSERT ON employee_evaluations
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_evaluation_tenant_mismatch') END;
 SELECT CASE WHEN NEW.evaluator_agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.evaluator_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_evaluator_tenant_mismatch') END;
 SELECT CASE WHEN NEW.evaluator_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.evaluator_user_id) THEN RAISE(ABORT,'employee_evaluator_user_mismatch') END;
END;

-- trigger: trg_employee_memories_event_link
CREATE TRIGGER trg_employee_memories_event_link BEFORE INSERT ON employee_memory_events
WHEN NEW.memory_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM employee_memories WHERE id=NEW.memory_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_memory_mismatch') END;
END;

-- trigger: trg_employee_memories_tenant_insert
CREATE TRIGGER trg_employee_memories_tenant_insert BEFORE INSERT ON employee_memories
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_tenant_mismatch') END;
 SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by) THEN RAISE(ABORT,'employee_memory_actor_mismatch') END;
END;

-- trigger: trg_employee_memories_tenant_update
CREATE TRIGGER trg_employee_memories_tenant_update BEFORE UPDATE ON employee_memories
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_tenant_mismatch') END;
END;

-- trigger: trg_employee_memory_event_project_insert
CREATE TRIGGER trg_employee_memory_event_project_insert
BEFORE INSERT ON employee_memory_events BEGIN
 SELECT CASE WHEN NEW.project_id IS NULL THEN RAISE(ABORT,'employee_memory_event_project_required') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_project_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_employee_tenant_mismatch') END;
 SELECT CASE WHEN NEW.memory_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM employee_memories WHERE id=NEW.memory_id AND tenant_id=NEW.tenant_id AND project_id=NEW.project_id AND employee_agent_id=NEW.employee_agent_id) THEN RAISE(ABORT,'employee_memory_event_triple_mismatch') END;
END;

-- trigger: trg_employee_memory_event_project_update
CREATE TRIGGER trg_employee_memory_event_project_update
BEFORE UPDATE ON employee_memory_events BEGIN
 SELECT CASE WHEN NEW.project_id IS NULL THEN RAISE(ABORT,'employee_memory_event_project_required') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_project_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_employee_tenant_mismatch') END;
 SELECT CASE WHEN NEW.memory_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM employee_memories WHERE id=NEW.memory_id AND tenant_id=NEW.tenant_id AND project_id=NEW.project_id AND employee_agent_id=NEW.employee_agent_id) THEN RAISE(ABORT,'employee_memory_event_triple_mismatch') END;
END;

-- trigger: trg_employee_memory_events_tenant_insert
CREATE TRIGGER trg_employee_memory_events_tenant_insert BEFORE INSERT ON employee_memory_events
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_tenant_mismatch') END;
 SELECT CASE WHEN NEW.actor_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.actor_user_id) THEN RAISE(ABORT,'employee_memory_event_actor_mismatch') END;
END;

-- trigger: trg_employee_memory_project_insert
CREATE TRIGGER trg_employee_memory_project_insert
BEFORE INSERT ON employee_memories BEGIN
 SELECT CASE WHEN NEW.project_id IS NULL THEN RAISE(ABORT,'employee_memory_project_required') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_project_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_employee_tenant_mismatch') END;
END;

-- trigger: trg_employee_memory_project_update
CREATE TRIGGER trg_employee_memory_project_update
BEFORE UPDATE ON employee_memories BEGIN
 SELECT CASE WHEN NEW.project_id IS NULL THEN RAISE(ABORT,'employee_memory_project_required') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_project_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_employee_tenant_mismatch') END;
END;

-- trigger: trg_employee_tool_grants_tenant_insert
CREATE TRIGGER trg_employee_tool_grants_tenant_insert BEFORE INSERT ON employee_tool_grants
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_tool_grant_agent_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM tenant_tool_connections WHERE id=NEW.connection_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_tool_grant_connection_mismatch') END;
END;

-- trigger: trg_employee_tool_grants_tenant_update
CREATE TRIGGER trg_employee_tool_grants_tenant_update BEFORE UPDATE ON employee_tool_grants
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_tool_grant_agent_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM tenant_tool_connections WHERE id=NEW.connection_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_tool_grant_connection_mismatch') END;
END;

-- trigger: trg_env_tenant_insert
CREATE TRIGGER trg_env_tenant_insert BEFORE INSERT ON project_environments BEGIN SELECT RAISE(ABORT,'tenant_mismatch_project') WHERE NOT EXISTS(SELECT 1 FROM projects WHERE id=NEW.project_id AND tenant_id=NEW.tenant_id); END;

-- trigger: trg_env_tenant_update
CREATE TRIGGER trg_env_tenant_update BEFORE UPDATE OF tenant_id,project_id ON project_environments BEGIN SELECT RAISE(ABORT,'tenant_mismatch_project') WHERE NOT EXISTS(SELECT 1 FROM projects WHERE id=NEW.project_id AND tenant_id=NEW.tenant_id); END;

-- trigger: trg_generated_apps_tenant_insert
CREATE TRIGGER trg_generated_apps_tenant_insert BEFORE INSERT ON generated_apps
BEGIN
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'generated_app_project_tenant_mismatch') END;
END;

-- trigger: trg_generated_apps_tenant_update
CREATE TRIGGER trg_generated_apps_tenant_update BEFORE UPDATE ON generated_apps
BEGIN
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'generated_app_project_tenant_mismatch') END;
END;

-- trigger: trg_manager_access_scope_insert
CREATE TRIGGER trg_manager_access_scope_insert BEFORE INSERT ON manager_project_access
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
END;

-- trigger: trg_manager_access_scope_update
CREATE TRIGGER trg_manager_access_scope_update BEFORE UPDATE ON manager_project_access
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
END;

-- trigger: trg_manager_action_events_tenant_insert
CREATE TRIGGER trg_manager_action_events_tenant_insert BEFORE INSERT ON manager_action_events
BEGIN
 SELECT CASE WHEN NEW.manager_id IS NOT NULL AND (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager_action_manager_tenant_mismatch') END;
 SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager_action_task_tenant_mismatch') END;
END;

-- trigger: trg_manager_assignments_scope_insert
CREATE TRIGGER trg_manager_assignments_scope_insert BEFORE INSERT ON manager_assignments
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id AND NEW.employee_agent_id IS NOT NULL THEN RAISE(ABORT,'employee tenant mismatch') END;
 SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.tenant_id=NEW.tenant_id AND a.revoked_at IS NULL AND a.access_level IN ('work','manage')) THEN RAISE(ABORT,'manager has no work access to project') END;
END;

-- trigger: trg_manager_assignments_scope_update
CREATE TRIGGER trg_manager_assignments_scope_update
BEFORE UPDATE ON manager_assignments
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
  SELECT CASE WHEN NEW.employee_agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee tenant mismatch') END;
  SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'assignment task tenant mismatch') END;
  SELECT CASE WHEN NEW.task_id IS NOT NULL AND (SELECT project_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.project_id THEN RAISE(ABORT,'assignment task project mismatch') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.tenant_id=NEW.tenant_id AND a.revoked_at IS NULL AND a.access_level IN ('work','manage')) THEN RAISE(ABORT,'manager has no work access to project') END;
END;

-- trigger: trg_manager_assignments_task_scope_insert
CREATE TRIGGER trg_manager_assignments_task_scope_insert
BEFORE INSERT ON manager_assignments
WHEN NEW.task_id IS NOT NULL
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'assignment task tenant mismatch') END;
  SELECT CASE WHEN (SELECT project_id FROM tasks WHERE id=NEW.task_id) IS NOT NEW.project_id THEN RAISE(ABORT,'assignment task project mismatch') END;
END;

-- trigger: trg_manager_context_scope_insert
CREATE TRIGGER trg_manager_context_scope_insert BEFORE INSERT ON manager_private_context
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context manager tenant mismatch') END;
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context project tenant mismatch') END;
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'manager has no project access') END;
END;

-- trigger: trg_manager_context_scope_update
CREATE TRIGGER trg_manager_context_scope_update BEFORE UPDATE ON manager_private_context
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context manager tenant mismatch') END;
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context project tenant mismatch') END;
 SELECT CASE WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'manager has no project access') END;
END;

-- trigger: trg_manager_delegations_actor_scope_insert
CREATE TRIGGER trg_manager_delegations_actor_scope_insert
BEFORE INSERT ON manager_delegations
WHEN NEW.shared_by IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.shared_by) THEN RAISE(ABORT,'delegation actor tenant mismatch') END;
END;

-- trigger: trg_manager_delegations_scope_insert
CREATE TRIGGER trg_manager_delegations_scope_insert BEFORE INSERT ON manager_delegations
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.from_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'sender tenant mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.to_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'recipient tenant mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
 SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.from_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'sender has no project access') END;
 SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.to_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'recipient has no project access') END;
END;

-- trigger: trg_manager_delegations_scope_update
CREATE TRIGGER trg_manager_delegations_scope_update
BEFORE UPDATE ON manager_delegations
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.from_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'sender tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.to_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'recipient tenant mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END;
  SELECT CASE WHEN NEW.shared_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.shared_by) THEN RAISE(ABORT,'delegation actor tenant mismatch') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.from_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'sender has no project access') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.to_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'recipient has no project access') END;
END;

-- trigger: trg_manager_workspace_scope_insert
CREATE TRIGGER trg_manager_workspace_scope_insert BEFORE INSERT ON project_workspaces
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'workspace project tenant mismatch') END;
END;

-- trigger: trg_manager_workspace_scope_update
CREATE TRIGGER trg_manager_workspace_scope_update BEFORE UPDATE ON project_workspaces
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'workspace project tenant mismatch') END;
END;

-- trigger: trg_marketplace_listing_employee_tenant_insert
CREATE TRIGGER trg_marketplace_listing_employee_tenant_insert BEFORE INSERT ON marketplace_listings
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.seller_tenant_id THEN RAISE(ABORT,'marketplace_employee_seller_tenant_mismatch') END;
END;

-- trigger: trg_marketplace_listing_employee_tenant_update
CREATE TRIGGER trg_marketplace_listing_employee_tenant_update BEFORE UPDATE ON marketplace_listings
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.seller_tenant_id THEN RAISE(ABORT,'marketplace_employee_seller_tenant_mismatch') END;
END;

-- trigger: trg_marketplace_order_parties_insert
CREATE TRIGGER trg_marketplace_order_parties_insert BEFORE INSERT ON marketplace_orders
BEGIN
 SELECT CASE WHEN (SELECT seller_tenant_id FROM marketplace_listings WHERE id=NEW.listing_id) IS NOT NEW.seller_tenant_id THEN RAISE(ABORT,'marketplace_order_seller_mismatch') END;
 SELECT CASE WHEN NEW.buyer_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.buyer_tenant_id AND user_id=NEW.buyer_user_id) THEN RAISE(ABORT,'marketplace_order_buyer_mismatch') END;
END;

-- trigger: trg_marketplace_order_parties_update
CREATE TRIGGER trg_marketplace_order_parties_update BEFORE UPDATE ON marketplace_orders
BEGIN
 SELECT CASE WHEN (SELECT seller_tenant_id FROM marketplace_listings WHERE id=NEW.listing_id) IS NOT NEW.seller_tenant_id THEN RAISE(ABORT,'marketplace_order_seller_mismatch') END;
 SELECT CASE WHEN NEW.buyer_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.buyer_tenant_id AND user_id=NEW.buyer_user_id) THEN RAISE(ABORT,'marketplace_order_buyer_mismatch') END;
END;

-- trigger: trg_membership_insert_valid_refs
CREATE TRIGGER trg_membership_insert_valid_refs BEFORE INSERT ON tenant_memberships BEGIN SELECT RAISE(ABORT,'membership_tenant_missing') WHERE NOT EXISTS(SELECT 1 FROM tenants WHERE id=NEW.tenant_id); SELECT RAISE(ABORT,'membership_user_missing') WHERE NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND status='active'); END;

-- trigger: trg_membership_keep_owner_delete
CREATE TRIGGER trg_membership_keep_owner_delete BEFORE DELETE ON tenant_memberships WHEN OLD.role='owner' BEGIN SELECT RAISE(ABORT,'cannot_remove_last_owner') WHERE (SELECT COUNT(*) FROM tenant_memberships WHERE tenant_id=OLD.tenant_id AND role='owner')<=1; END;

-- trigger: trg_membership_keep_owner_update
CREATE TRIGGER trg_membership_keep_owner_update BEFORE UPDATE OF role,tenant_id ON tenant_memberships WHEN OLD.role='owner' BEGIN SELECT RAISE(ABORT,'cannot_remove_last_owner') WHERE NEW.role<>'owner' AND (SELECT COUNT(*) FROM tenant_memberships WHERE tenant_id=OLD.tenant_id AND role='owner')<=1; END;

-- trigger: trg_membership_update_valid_refs
CREATE TRIGGER trg_membership_update_valid_refs BEFORE UPDATE OF tenant_id,user_id,role ON tenant_memberships BEGIN SELECT RAISE(ABORT,'membership_tenant_missing') WHERE NOT EXISTS(SELECT 1 FROM tenants WHERE id=NEW.tenant_id); SELECT RAISE(ABORT,'membership_user_missing') WHERE NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND status='active'); END;

-- trigger: trg_model_provider_config_tenant_insert
CREATE TRIGGER trg_model_provider_config_tenant_insert BEFORE INSERT ON model_provider_configs
WHEN NEW.enabled=1
BEGIN
 SELECT CASE WHEN NEW.credential_secret_ref IS NULL THEN RAISE(ABORT,'enabled_model_provider_requires_secret_reference') END;
END;

-- trigger: trg_model_provider_config_tenant_update
CREATE TRIGGER trg_model_provider_config_tenant_update BEFORE UPDATE ON model_provider_configs
WHEN NEW.enabled=1
BEGIN
 SELECT CASE WHEN NEW.credential_secret_ref IS NULL THEN RAISE(ABORT,'enabled_model_provider_requires_secret_reference') END;
END;

-- trigger: trg_owner_assistant_message_scope
CREATE TRIGGER trg_owner_assistant_message_scope
BEFORE INSERT ON owner_assistant_messages
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM owner_assistant_conversations c
    WHERE c.id=NEW.conversation_id AND c.tenant_id=NEW.tenant_id AND c.owner_user_id=NEW.owner_user_id
  ) THEN RAISE(ABORT,'owner_assistant_message_scope_mismatch') END;
END;

-- trigger: trg_owner_directive_creator_scope
CREATE TRIGGER trg_owner_directive_creator_scope BEFORE INSERT ON owner_directives BEGIN SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.created_by) THEN RAISE(ABORT,'owner_directive_creator_scope_mismatch') END; END;

-- trigger: trg_owner_directive_revoker_scope
CREATE TRIGGER trg_owner_directive_revoker_scope BEFORE UPDATE OF status,revoked_by ON owner_directives WHEN NEW.status='revoked' BEGIN SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.revoked_by) THEN RAISE(ABORT,'owner_directive_revoker_scope_mismatch') END; END;

-- trigger: trg_project_environments_scope_insert
CREATE TRIGGER trg_project_environments_scope_insert
BEFORE INSERT ON project_environments
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'environment project tenant mismatch') END;
END;

-- trigger: trg_project_environments_scope_update
CREATE TRIGGER trg_project_environments_scope_update
BEFORE UPDATE ON project_environments
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'environment project tenant mismatch') END;
END;

-- trigger: trg_project_repository_connections_scope_insert
CREATE TRIGGER trg_project_repository_connections_scope_insert
BEFORE INSERT ON project_repository_connections
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
  THEN RAISE(ABORT,'repository_project_tenant_mismatch') END;
 SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by
 ) THEN RAISE(ABORT,'repository_creator_tenant_mismatch') END;
END;

-- trigger: trg_project_repository_connections_scope_update
CREATE TRIGGER trg_project_repository_connections_scope_update
BEFORE UPDATE ON project_repository_connections
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
  THEN RAISE(ABORT,'repository_project_tenant_mismatch') END;
 SELECT CASE WHEN NEW.created_by IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by
 ) THEN RAISE(ABORT,'repository_creator_tenant_mismatch') END;
END;

-- trigger: trg_referral_owner_tenant_insert
CREATE TRIGGER trg_referral_owner_tenant_insert BEFORE INSERT ON referrals_affiliates
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.owner_user_id) THEN RAISE(ABORT,'referral_owner_tenant_mismatch') END;
END;

-- trigger: trg_referral_owner_tenant_update
CREATE TRIGGER trg_referral_owner_tenant_update BEFORE UPDATE ON referrals_affiliates
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.owner_user_id) THEN RAISE(ABORT,'referral_owner_tenant_mismatch') END;
END;

-- trigger: trg_repository_signed_approval_immutable_binding
CREATE TRIGGER trg_repository_signed_approval_immutable_binding
BEFORE UPDATE ON repository_signed_approvals
WHEN OLD.consumed_at IS NOT NULL
  OR NEW.tenant_id IS NOT OLD.tenant_id
  OR NEW.approval_id IS NOT OLD.approval_id
  OR NEW.project_id IS NOT OLD.project_id
  OR NEW.employee_agent_id IS NOT OLD.employee_agent_id
  OR NEW.repository_owner IS NOT OLD.repository_owner
  OR NEW.repository_name IS NOT OLD.repository_name
  OR NEW.branch_name IS NOT OLD.branch_name
  OR NEW.commit_sha IS NOT OLD.commit_sha
  OR NEW.tests_manifest_sha256 IS NOT OLD.tests_manifest_sha256
  OR NEW.payload_sha256 IS NOT OLD.payload_sha256
  OR NEW.signature_b64 IS NOT OLD.signature_b64
  OR NEW.signing_key_version IS NOT OLD.signing_key_version
BEGIN
  SELECT RAISE(ABORT,'signed_approval_binding_immutable');
END;

-- trigger: trg_repository_signed_approval_nonce
CREATE TRIGGER trg_repository_signed_approval_nonce
AFTER INSERT ON repository_signed_approvals
WHEN NEW.nonce=''
BEGIN
 UPDATE repository_signed_approvals
 SET nonce=lower(hex(randomblob(16))),
     repo_url='https://github.com/'||NEW.repository_owner||'/'||NEW.repository_name
 WHERE id=NEW.id AND tenant_id=NEW.tenant_id;
END;

-- trigger: trg_repository_signed_approval_scope_insert
CREATE TRIGGER trg_repository_signed_approval_scope_insert
BEFORE INSERT ON repository_signed_approvals
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_tenant_mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_project_tenant_mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_employee_tenant_mismatch') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by AND role='owner'
  ) THEN RAISE(ABORT,'signed_approval_creator_must_be_owner') END;
END;

-- trigger: trg_repository_signed_approval_scope_update
CREATE TRIGGER trg_repository_signed_approval_scope_update
BEFORE UPDATE ON repository_signed_approvals
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_tenant_mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_project_tenant_mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_employee_tenant_mismatch') END;
END;

-- trigger: trg_scheduled_posts_tenant_insert
CREATE TRIGGER trg_scheduled_posts_tenant_insert BEFORE INSERT ON scheduled_posts
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM social_channels WHERE id=NEW.social_channel_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_channel_tenant_mismatch') END;
 SELECT CASE WHEN NEW.video_project_id IS NOT NULL AND (SELECT tenant_id FROM video_projects WHERE id=NEW.video_project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_video_tenant_mismatch') END;
 SELECT CASE WHEN NEW.approval_id IS NOT NULL AND (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_approval_tenant_mismatch') END;
END;

-- trigger: trg_scheduled_posts_tenant_update
CREATE TRIGGER trg_scheduled_posts_tenant_update BEFORE UPDATE ON scheduled_posts
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM social_channels WHERE id=NEW.social_channel_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_channel_tenant_mismatch') END;
 SELECT CASE WHEN NEW.video_project_id IS NOT NULL AND (SELECT tenant_id FROM video_projects WHERE id=NEW.video_project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_video_tenant_mismatch') END;
 SELECT CASE WHEN NEW.approval_id IS NOT NULL AND (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'scheduled_post_approval_tenant_mismatch') END;
END;

-- trigger: trg_social_channels_connection_tenant_insert
CREATE TRIGGER trg_social_channels_connection_tenant_insert BEFORE INSERT ON social_channels
WHEN NEW.connection_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM tenant_tool_connections WHERE id=NEW.connection_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'social_channel_connection_tenant_mismatch') END;
END;

-- trigger: trg_social_channels_connection_tenant_update
CREATE TRIGGER trg_social_channels_connection_tenant_update BEFORE UPDATE ON social_channels
WHEN NEW.connection_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM tenant_tool_connections WHERE id=NEW.connection_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'social_channel_connection_tenant_mismatch') END;
END;

-- trigger: trg_tasks_scope_insert
CREATE TRIGGER trg_tasks_scope_insert
BEFORE INSERT ON tasks
BEGIN
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'task project tenant mismatch') END;
  SELECT CASE WHEN NEW.agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'task agent tenant mismatch') END;
END;

-- trigger: trg_tasks_scope_update
CREATE TRIGGER trg_tasks_scope_update
BEFORE UPDATE ON tasks
BEGIN
  SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'task project tenant mismatch') END;
  SELECT CASE WHEN NEW.agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'task agent tenant mismatch') END;
END;

-- trigger: trg_tasks_tenant_insert
CREATE TRIGGER trg_tasks_tenant_insert BEFORE INSERT ON tasks BEGIN SELECT RAISE(ABORT,'tenant_mismatch_project') WHERE NEW.project_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM projects WHERE id=NEW.project_id AND tenant_id=NEW.tenant_id); SELECT RAISE(ABORT,'tenant_mismatch_agent') WHERE NEW.agent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM agents WHERE id=NEW.agent_id AND tenant_id=NEW.tenant_id); END;

-- trigger: trg_tasks_tenant_update
CREATE TRIGGER trg_tasks_tenant_update BEFORE UPDATE OF tenant_id,project_id,agent_id ON tasks BEGIN SELECT RAISE(ABORT,'tenant_mismatch_project') WHERE NEW.project_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM projects WHERE id=NEW.project_id AND tenant_id=NEW.tenant_id); SELECT RAISE(ABORT,'tenant_mismatch_agent') WHERE NEW.agent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM agents WHERE id=NEW.agent_id AND tenant_id=NEW.tenant_id); END;

-- trigger: trg_tool_connection_owner_update
CREATE TRIGGER trg_tool_connection_owner_update BEFORE UPDATE ON tenant_tool_connections
WHEN NEW.owner_user_id IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.owner_user_id) THEN RAISE(ABORT,'tool_connection_owner_tenant_mismatch') END;
END;

-- trigger: trg_tool_connection_verified_insert
CREATE TRIGGER trg_tool_connection_verified_insert BEFORE INSERT ON tenant_tool_connections
WHEN NEW.connection_state IN ('connected','verified','limited') AND NEW.credential_secret_ref IS NULL
BEGIN
 SELECT RAISE(ABORT,'verified_tool_connection_requires_secret_reference');
END;

-- trigger: trg_tool_connection_verified_update
CREATE TRIGGER trg_tool_connection_verified_update BEFORE UPDATE ON tenant_tool_connections
WHEN NEW.connection_state IN ('connected','verified','limited') AND NEW.credential_secret_ref IS NULL
BEGIN
 SELECT RAISE(ABORT,'verified_tool_connection_requires_secret_reference');
END;

-- trigger: trg_tool_connections_owner_scope
CREATE TRIGGER trg_tool_connections_owner_scope BEFORE INSERT ON tenant_tool_connections
WHEN NEW.owner_user_id IS NOT NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.owner_user_id) THEN RAISE(ABORT,'tool_connection_owner_tenant_mismatch') END;
END;

-- trigger: trg_treasury_no_journal_rewrite
CREATE TRIGGER trg_treasury_no_journal_rewrite BEFORE UPDATE ON treasury_journals WHEN OLD.status IN ('posted','voided','reversed') BEGIN SELECT RAISE(ABORT,'final_journal_is_immutable'); END;

-- trigger: trg_treasury_no_line_delete_after_post
CREATE TRIGGER trg_treasury_no_line_delete_after_post BEFORE DELETE ON treasury_journal_lines WHEN (SELECT status FROM treasury_journals WHERE id=OLD.journal_id) IN ('posted','voided','reversed') BEGIN SELECT RAISE(ABORT,'posted_journal_is_immutable'); END;

-- trigger: trg_treasury_no_line_insert_after_post
CREATE TRIGGER trg_treasury_no_line_insert_after_post BEFORE INSERT ON treasury_journal_lines WHEN (SELECT status FROM treasury_journals WHERE id=NEW.journal_id) IN ('posted','voided','reversed') BEGIN SELECT RAISE(ABORT,'posted_journal_is_immutable'); END;

-- trigger: trg_treasury_no_line_update_after_post
CREATE TRIGGER trg_treasury_no_line_update_after_post BEFORE UPDATE ON treasury_journal_lines WHEN (SELECT status FROM treasury_journals WHERE id=OLD.journal_id) IN ('posted','voided','reversed') BEGIN SELECT RAISE(ABORT,'posted_journal_is_immutable'); END;

-- trigger: trg_treasury_post_balanced
CREATE TRIGGER trg_treasury_post_balanced BEFORE UPDATE OF status ON treasury_journals WHEN NEW.status='posted' AND OLD.status<>'posted' BEGIN SELECT CASE WHEN (SELECT COUNT(*) FROM treasury_journal_lines WHERE journal_id=NEW.id)<2 THEN RAISE(ABORT,'journal_requires_two_lines') WHEN (SELECT COALESCE(SUM(CASE WHEN direction='debit' THEN amount_minor ELSE 0 END),0) FROM treasury_journal_lines WHERE journal_id=NEW.id)<>(SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount_minor ELSE 0 END),0) FROM treasury_journal_lines WHERE journal_id=NEW.id) THEN RAISE(ABORT,'journal_not_balanced') END; END;

-- trigger: trg_usage_meter_actor_insert
CREATE TRIGGER trg_usage_meter_actor_insert BEFORE INSERT ON usage_meter_events
BEGIN
 SELECT CASE WHEN NEW.principal_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.principal_user_id) THEN RAISE(ABORT,'usage_meter_user_tenant_mismatch') END;
 SELECT CASE WHEN NEW.employee_agent_id IS NOT NULL AND (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'usage_meter_agent_tenant_mismatch') END;
END;

-- trigger: trg_user_conversation_project_insert
CREATE TRIGGER trg_user_conversation_project_insert BEFORE INSERT ON user_conversations
WHEN NEW.project_id IS NOT NULL BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'user_conversation_project_tenant_mismatch') END;
END;

-- trigger: trg_user_conversation_project_update
CREATE TRIGGER trg_user_conversation_project_update
BEFORE UPDATE ON user_conversations
WHEN NEW.project_id IS NOT NULL BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'user_conversation_project_tenant_mismatch') END;
END;

-- trigger: trg_user_role_binding_membership_insert
CREATE TRIGGER trg_user_role_binding_membership_insert BEFORE INSERT ON user_role_bindings
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.user_id) THEN RAISE(ABORT,'user_role_binding_membership_mismatch') END;
 SELECT CASE WHEN NEW.granted_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.granted_by) THEN RAISE(ABORT,'user_role_binding_grantor_mismatch') END;
END;

-- trigger: trg_user_role_binding_membership_update
CREATE TRIGGER trg_user_role_binding_membership_update BEFORE UPDATE ON user_role_bindings
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.user_id) THEN RAISE(ABORT,'user_role_binding_membership_mismatch') END;
 SELECT CASE WHEN NEW.granted_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.granted_by) THEN RAISE(ABORT,'user_role_binding_grantor_mismatch') END;
END;

-- trigger: trg_video_project_brand_tenant_insert
CREATE TRIGGER trg_video_project_brand_tenant_insert BEFORE INSERT ON video_projects
WHEN NEW.brand_kit_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM brand_kits WHERE id=NEW.brand_kit_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'video_project_brand_tenant_mismatch') END;
END;

-- trigger: trg_video_project_brand_tenant_update
CREATE TRIGGER trg_video_project_brand_tenant_update BEFORE UPDATE ON video_projects
WHEN NEW.brand_kit_id IS NOT NULL
BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM brand_kits WHERE id=NEW.brand_kit_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'video_project_brand_tenant_mismatch') END;
END;

-- trigger: trg_voice_sessions_tenant_insert
CREATE TRIGGER trg_voice_sessions_tenant_insert BEFORE INSERT ON voice_sessions
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.user_id) THEN RAISE(ABORT,'voice_session_user_tenant_mismatch') END;
END;

-- trigger: user_personal_memories_membership_insert
CREATE TRIGGER user_personal_memories_membership_insert
BEFORE INSERT ON user_personal_memories
WHEN NOT EXISTS (
  SELECT 1 FROM tenant_memberships m
  WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.user_id
)
BEGIN
  SELECT RAISE(ABORT,'user_personal_memory_membership_mismatch');
END;

-- trigger: user_personal_memories_membership_update
CREATE TRIGGER user_personal_memories_membership_update
BEFORE UPDATE OF tenant_id,user_id ON user_personal_memories
WHEN NOT EXISTS (
  SELECT 1 FROM tenant_memberships m
  WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.user_id
)
BEGIN
  SELECT RAISE(ABORT,'user_personal_memory_membership_mismatch');
END;

