-- Read-only schema-only fixture extracted from Production D1 at recorded migration state 20.
-- No user rows, credentials, sessions, tokens, or business data are included.
-- This is a test fixture, NOT a backup and NOT an executable Production migration.
PRAGMA foreign_keys=OFF;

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
    );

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

-- table: auth_sessions
CREATE TABLE auth_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    , tenant_id TEXT REFERENCES tenants(id));

-- table: billing_events
CREATE TABLE billing_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  provider_event_ref TEXT NOT NULL,
  event_type TEXT NOT NULL,
  amount_minor INTEGER CHECK (amount_minor IS NULL OR amount_minor >= 0),
  currency TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','verified','rejected','refunded')),
  payload_hash TEXT,
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(provider,provider_event_ref)
);

-- table: conversation_messages
CREATE TABLE conversation_messages (id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,role TEXT NOT NULL CHECK(role IN ('user','assistant','system')),content_text TEXT NOT NULL DEFAULT '',modality TEXT NOT NULL DEFAULT 'text' CHECK(modality IN ('text','image','file','audio','mixed')),attachments_json TEXT NOT NULL DEFAULT '[]',model TEXT,input_tokens INTEGER NOT NULL DEFAULT 0,output_tokens INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: conversations
CREATE TABLE conversations (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,title TEXT NOT NULL DEFAULT 'محادثة جديدة',status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived','deleted')),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),FOREIGN KEY(tenant_id,user_id) REFERENCES tenant_memberships(tenant_id,user_id) ON DELETE CASCADE);

-- table: feature_flags
CREATE TABLE feature_flags (
  key TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  mode TEXT NOT NULL DEFAULT 'preview' CHECK (mode IN ('preview','active','disabled')),
  notes TEXT
);

-- table: feature_usage
CREATE TABLE feature_usage (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT,
  units_used INTEGER NOT NULL DEFAULT 0 CHECK (units_used >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,feature_key,period_start)
);

-- table: login_attempts
CREATE TABLE login_attempts (id TEXT PRIMARY KEY, ip_hash TEXT NOT NULL, attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), success INTEGER NOT NULL DEFAULT 0 CHECK(success IN (0,1)));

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

-- table: output_branding_rules
CREATE TABLE output_branding_rules (
  id TEXT PRIMARY KEY,
  output_scope TEXT NOT NULL UNIQUE CHECK (output_scope IN ('customer_deliverable','owner_personal','owner_channel')),
  free_policy TEXT NOT NULL CHECK (free_policy IN ('mandatory','optional','none')),
  paid_policy TEXT NOT NULL CHECK (paid_policy IN ('mandatory','optional','none')),
  notes TEXT
);

-- table: owner_bootstrap_tokens
CREATE TABLE owner_bootstrap_tokens (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: password_reset_codes
CREATE TABLE password_reset_codes (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,code_hash TEXT NOT NULL,expires_at TEXT NOT NULL,used_at TEXT,attempts INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: pending_registrations
CREATE TABLE pending_registrations (id TEXT PRIMARY KEY,email TEXT NOT NULL COLLATE NOCASE UNIQUE,display_name TEXT NOT NULL,password_hash TEXT NOT NULL,verification_hash TEXT NOT NULL,expires_at TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 8),created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));

-- table: plan_entitlements
CREATE TABLE plan_entitlements (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES subscription_plans(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  included_units INTEGER CHECK (included_units IS NULL OR included_units >= 0),
  unit_period TEXT CHECK (unit_period IS NULL OR unit_period IN ('day','month','year','lifetime')),
  config_json TEXT NOT NULL DEFAULT '{}',
  UNIQUE(plan_id, feature_key)
);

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

-- table: schema_migrations
CREATE TABLE schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

-- table: subscription_plans
CREATE TABLE subscription_plans (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  audience TEXT NOT NULL CHECK (audience IN ('individual','creator','business','all')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','retired')),
  price_minor INTEGER CHECK (price_minor IS NULL OR price_minor >= 0),
  currency TEXT,
  billing_interval TEXT CHECK (billing_interval IS NULL OR billing_interval IN ('monthly','yearly','custom')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: subscriptions
CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES subscription_plans(id),
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','trialing','active','past_due','cancelled','expired')),
  provider TEXT,
  provider_customer_ref TEXT,
  provider_subscription_ref TEXT,
  current_period_start TEXT,
  current_period_end TEXT,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0 CHECK (cancel_at_period_end IN (0,1)),
  activated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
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

-- table: tenants
CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tenant_type TEXT NOT NULL CHECK (tenant_type IN ('personal','organization')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: treasury_accounts
CREATE TABLE treasury_accounts (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK(account_type IN ('asset','income','expense','liability','equity','reserve')),
  currency TEXT NOT NULL DEFAULT 'EGP',
  is_system INTEGER NOT NULL DEFAULT 1 CHECK(is_system IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: treasury_allocations
CREATE TABLE treasury_allocations (
  id TEXT PRIMARY KEY,
  revenue_source TEXT NOT NULL REFERENCES treasury_revenue_sources(code),
  destination_account_id TEXT NOT NULL REFERENCES treasury_accounts(id),
  percentage_basis_points INTEGER NOT NULL CHECK(percentage_basis_points BETWEEN 0 AND 10000),
  priority INTEGER NOT NULL DEFAULT 100,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(revenue_source,destination_account_id)
);

-- table: treasury_audit_log
CREATE TABLE treasury_audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: treasury_journal_lines
CREATE TABLE treasury_journal_lines (
  id TEXT PRIMARY KEY,
  journal_id TEXT NOT NULL REFERENCES treasury_journals(id) ON DELETE RESTRICT,
  account_id TEXT NOT NULL REFERENCES treasury_accounts(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK(direction IN ('debit','credit')),
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  memo TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: treasury_journals
CREATE TABLE treasury_journals (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  entry_type TEXT NOT NULL CHECK(entry_type IN ('revenue','expense','refund','fee','transfer','adjustment','allocation')),
  source_category TEXT,
  source_detail TEXT,
  description TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'EGP',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','posted','voided','reversed')),
  external_reference TEXT,
  idempotency_key TEXT UNIQUE,
  created_by TEXT,
  verified_by TEXT,
  posted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: treasury_payment_channels
CREATE TABLE treasury_payment_channels (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  channel_type TEXT NOT NULL CHECK(channel_type IN ('card','bank_transfer','instant_transfer','mobile_wallet','cash_voucher','payment_link','international_gateway','other')),
  provider_name TEXT,
  currencies_json TEXT NOT NULL DEFAULT '["EGP"]',
  countries_json TEXT NOT NULL DEFAULT '["EG"]',
  status TEXT NOT NULL DEFAULT 'unconfigured' CHECK(status IN ('unconfigured','testing','active','paused','unavailable')),
  supports_recurring INTEGER NOT NULL DEFAULT 0 CHECK(supports_recurring IN (0,1)),
  fee_model TEXT,
  setup_cost_minor INTEGER NOT NULL DEFAULT 0 CHECK(setup_cost_minor >= 0),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: treasury_payment_providers
CREATE TABLE treasury_payment_providers (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  provider_name TEXT NOT NULL,
  provider_type TEXT NOT NULL CHECK(provider_type IN ('aggregator','bank','wallet_network','cash_network','manual_transfer','international')),
  status TEXT NOT NULL DEFAULT 'research' CHECK(status IN ('research','eligible_to_apply','sandbox','active','rejected','paused')),
  methods_json TEXT NOT NULL DEFAULT '[]',
  countries_json TEXT NOT NULL DEFAULT '["EG"]',
  currencies_json TEXT NOT NULL DEFAULT '["EGP"]',
  setup_fee_status TEXT NOT NULL DEFAULT 'unknown' CHECK(setup_fee_status IN ('unknown','none_confirmed','fee_applies')),
  recurring_support INTEGER NOT NULL DEFAULT 0 CHECK(recurring_support IN (0,1)),
  docs_url TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: treasury_payouts
CREATE TABLE treasury_payouts (
  id TEXT PRIMARY KEY,
  journal_id TEXT REFERENCES treasury_journals(id) ON DELETE RESTRICT,
  payee_type TEXT NOT NULL CHECK(payee_type IN ('owner','vendor','contractor','refund','tax','other')),
  payee_reference TEXT,
  purpose TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  currency TEXT NOT NULL DEFAULT 'EGP',
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','processing','paid','rejected','failed','cancelled')),
  requested_by TEXT,
  approved_by TEXT,
  payment_reference TEXT,
  requested_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  paid_at TEXT
);

-- table: treasury_reconciliations
CREATE TABLE treasury_reconciliations (
  id TEXT PRIMARY KEY,
  channel_id TEXT REFERENCES treasury_payment_channels(id),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  currency TEXT NOT NULL,
  provider_total_minor INTEGER NOT NULL,
  ledger_total_minor INTEGER NOT NULL,
  difference_minor INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','matched','discrepancy','resolved')),
  notes TEXT,
  checked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- table: treasury_revenue_sources
CREATE TABLE treasury_revenue_sources (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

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

-- table: users
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
, password_hash TEXT, email_verified_at TEXT, last_login_at TEXT);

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

-- index: idx_approvals_tenant_status
CREATE INDEX idx_approvals_tenant_status ON approvals(tenant_id,status,created_at);

-- index: idx_audit_events_tenant_created
CREATE INDEX idx_audit_events_tenant_created ON audit_events(tenant_id,created_at);

-- index: idx_audit_tenant_created
CREATE INDEX idx_audit_tenant_created ON audit_events(tenant_id,created_at);

-- index: idx_auth_sessions_expiry
CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);

-- index: idx_auth_sessions_tenant_user
CREATE INDEX idx_auth_sessions_tenant_user ON auth_sessions(tenant_id,user_id);

-- index: idx_auth_sessions_user
CREATE INDEX idx_auth_sessions_user ON auth_sessions(user_id);

-- index: idx_conversation_messages_timeline
CREATE INDEX idx_conversation_messages_timeline ON conversation_messages(conversation_id,created_at,id);

-- index: idx_conversations_user_updated
CREATE INDEX idx_conversations_user_updated ON conversations(tenant_id,user_id,status,updated_at DESC);

-- index: idx_env_tenant_project
CREATE INDEX idx_env_tenant_project ON project_environments(tenant_id,project_id);

-- index: idx_login_attempts_ip_time
CREATE INDEX idx_login_attempts_ip_time ON login_attempts(ip_hash,attempted_at);

-- index: idx_manager_access_scope
CREATE INDEX idx_manager_access_scope ON manager_project_access(tenant_id, manager_id, project_id, revoked_at);

-- index: idx_manager_assignments_queue
CREATE INDEX idx_manager_assignments_queue ON manager_assignments(tenant_id, manager_id, status, created_at);

-- index: idx_manager_context_scope
CREATE INDEX idx_manager_context_scope ON manager_private_context(tenant_id, manager_id, project_id, visibility);

-- index: idx_manager_delegations_to
CREATE INDEX idx_manager_delegations_to ON manager_delegations(tenant_id, to_manager_id, status);

-- index: idx_memberships_user
CREATE INDEX idx_memberships_user ON tenant_memberships(user_id);

-- index: idx_memberships_user_tenant
CREATE INDEX idx_memberships_user_tenant ON tenant_memberships(user_id,tenant_id);

-- index: idx_password_reset_user_created
CREATE INDEX idx_password_reset_user_created ON password_reset_codes(user_id,created_at DESC);

-- index: idx_pending_registrations_expiry
CREATE INDEX idx_pending_registrations_expiry ON pending_registrations(expires_at);

-- index: idx_project_workspaces_project
CREATE INDEX idx_project_workspaces_project ON project_workspaces(tenant_id, project_id);

-- index: idx_projects_tenant
CREATE INDEX idx_projects_tenant ON projects(tenant_id);

-- index: idx_sessions_user_expiry
CREATE INDEX idx_sessions_user_expiry ON auth_sessions(user_id,expires_at);

-- index: idx_subscriptions_tenant_status
CREATE INDEX idx_subscriptions_tenant_status ON subscriptions(tenant_id,status);

-- index: idx_tasks_tenant_status
CREATE INDEX idx_tasks_tenant_status ON tasks(tenant_id,status);

-- index: idx_tasks_tenant_status_priority
CREATE INDEX idx_tasks_tenant_status_priority ON tasks(tenant_id,status,priority);

-- index: idx_tenant_single_owner
CREATE UNIQUE INDEX idx_tenant_single_owner ON tenant_memberships(tenant_id) WHERE role='owner';

-- index: idx_treasury_journals_source
CREATE INDEX idx_treasury_journals_source ON treasury_journals(source_category,status,created_at);

-- index: idx_treasury_lines_account
CREATE INDEX idx_treasury_lines_account ON treasury_journal_lines(account_id,created_at);

-- index: idx_trend_items_tenant_time
CREATE INDEX idx_trend_items_tenant_time ON trend_items(tenant_id,observed_at);

-- index: idx_trends_tenant_observed
CREATE INDEX idx_trends_tenant_observed ON trend_items(tenant_id,observed_at);

-- index: idx_users_email_ci
CREATE UNIQUE INDEX idx_users_email_ci ON users(lower(email)) WHERE email IS NOT NULL;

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

-- trigger: trg_ai_usage_neuron_ceiling
CREATE TRIGGER trg_ai_usage_neuron_ceiling BEFORE UPDATE OF reserved_neurons ON ai_usage_daily WHEN NEW.reserved_neurons>8000 BEGIN SELECT RAISE(ABORT,'daily_ai_free_budget_exceeded'); END;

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

-- trigger: trg_env_tenant_insert
CREATE TRIGGER trg_env_tenant_insert BEFORE INSERT ON project_environments BEGIN SELECT RAISE(ABORT,'tenant_mismatch_project') WHERE NOT EXISTS(SELECT 1 FROM projects WHERE id=NEW.project_id AND tenant_id=NEW.tenant_id); END;

-- trigger: trg_env_tenant_update
CREATE TRIGGER trg_env_tenant_update BEFORE UPDATE OF tenant_id,project_id ON project_environments BEGIN SELECT RAISE(ABORT,'tenant_mismatch_project') WHERE NOT EXISTS(SELECT 1 FROM projects WHERE id=NEW.project_id AND tenant_id=NEW.tenant_id); END;

-- trigger: trg_manager_access_scope_insert
CREATE TRIGGER trg_manager_access_scope_insert BEFORE INSERT ON manager_project_access BEGIN SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END; SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END; END;

-- trigger: trg_manager_access_scope_update
CREATE TRIGGER trg_manager_access_scope_update BEFORE UPDATE ON manager_project_access BEGIN SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END; SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END; END;

-- trigger: trg_manager_assignments_scope_insert
CREATE TRIGGER trg_manager_assignments_scope_insert BEFORE INSERT ON manager_assignments BEGIN SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'manager tenant mismatch') END; SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END; SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id AND NEW.employee_agent_id IS NOT NULL THEN RAISE(ABORT,'employee tenant mismatch') END; SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.tenant_id=NEW.tenant_id AND a.revoked_at IS NULL AND a.access_level IN ('work','manage')) THEN RAISE(ABORT,'manager has no work access to project') END; END;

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
CREATE TRIGGER trg_manager_context_scope_insert BEFORE INSERT ON manager_private_context BEGIN SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context manager tenant mismatch') END; SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context project tenant mismatch') END; SELECT CASE WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'manager has no project access') END; END;

-- trigger: trg_manager_context_scope_update
CREATE TRIGGER trg_manager_context_scope_update BEFORE UPDATE ON manager_private_context BEGIN SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context manager tenant mismatch') END; SELECT CASE WHEN NEW.project_id IS NOT NULL AND (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'context project tenant mismatch') END; SELECT CASE WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'manager has no project access') END; END;

-- trigger: trg_manager_delegations_actor_scope_insert
CREATE TRIGGER trg_manager_delegations_actor_scope_insert
BEFORE INSERT ON manager_delegations
WHEN NEW.shared_by IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.shared_by) THEN RAISE(ABORT,'delegation actor tenant mismatch') END;
END;

-- trigger: trg_manager_delegations_scope_insert
CREATE TRIGGER trg_manager_delegations_scope_insert BEFORE INSERT ON manager_delegations BEGIN SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.from_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'sender tenant mismatch') END; SELECT CASE WHEN (SELECT tenant_id FROM ai_managers WHERE id=NEW.to_manager_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'recipient tenant mismatch') END; SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'project tenant mismatch') END; SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.from_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'sender has no project access') END; SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM manager_project_access a WHERE a.manager_id=NEW.to_manager_id AND a.project_id=NEW.project_id AND a.revoked_at IS NULL) THEN RAISE(ABORT,'recipient has no project access') END; END;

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
CREATE TRIGGER trg_manager_workspace_scope_insert BEFORE INSERT ON project_workspaces BEGIN SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'workspace project tenant mismatch') END; END;

-- trigger: trg_manager_workspace_scope_update
CREATE TRIGGER trg_manager_workspace_scope_update BEFORE UPDATE ON project_workspaces BEGIN SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'workspace project tenant mismatch') END; END;

-- trigger: trg_membership_insert_valid_refs
CREATE TRIGGER trg_membership_insert_valid_refs BEFORE INSERT ON tenant_memberships BEGIN SELECT RAISE(ABORT,'membership_tenant_missing') WHERE NOT EXISTS(SELECT 1 FROM tenants WHERE id=NEW.tenant_id); SELECT RAISE(ABORT,'membership_user_missing') WHERE NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND status='active'); END;

-- trigger: trg_membership_keep_owner_delete
CREATE TRIGGER trg_membership_keep_owner_delete BEFORE DELETE ON tenant_memberships WHEN OLD.role='owner' BEGIN SELECT RAISE(ABORT,'cannot_remove_last_owner') WHERE (SELECT COUNT(*) FROM tenant_memberships WHERE tenant_id=OLD.tenant_id AND role='owner')<=1; END;

-- trigger: trg_membership_keep_owner_update
CREATE TRIGGER trg_membership_keep_owner_update BEFORE UPDATE OF role,tenant_id ON tenant_memberships WHEN OLD.role='owner' BEGIN SELECT RAISE(ABORT,'cannot_remove_last_owner') WHERE NEW.role<>'owner' AND (SELECT COUNT(*) FROM tenant_memberships WHERE tenant_id=OLD.tenant_id AND role='owner')<=1; END;

-- trigger: trg_membership_update_valid_refs
CREATE TRIGGER trg_membership_update_valid_refs BEFORE UPDATE OF tenant_id,user_id,role ON tenant_memberships BEGIN SELECT RAISE(ABORT,'membership_tenant_missing') WHERE NOT EXISTS(SELECT 1 FROM tenants WHERE id=NEW.tenant_id); SELECT RAISE(ABORT,'membership_user_missing') WHERE NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND status='active'); END;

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

-- trigger: trg_treasury_no_journal_rewrite
CREATE TRIGGER trg_treasury_no_journal_rewrite
BEFORE UPDATE ON treasury_journals
WHEN OLD.status IN ('posted','voided','reversed')
BEGIN SELECT RAISE(ABORT,'final_journal_is_immutable'); END;

-- trigger: trg_treasury_no_line_delete_after_post
CREATE TRIGGER trg_treasury_no_line_delete_after_post
BEFORE DELETE ON treasury_journal_lines
WHEN (SELECT status FROM treasury_journals WHERE id=OLD.journal_id) IN ('posted','voided','reversed')
BEGIN SELECT RAISE(ABORT,'posted_journal_is_immutable'); END;

-- trigger: trg_treasury_no_line_insert_after_post
CREATE TRIGGER trg_treasury_no_line_insert_after_post
BEFORE INSERT ON treasury_journal_lines
WHEN (SELECT status FROM treasury_journals WHERE id=NEW.journal_id) IN ('posted','voided','reversed')
BEGIN SELECT RAISE(ABORT,'posted_journal_is_immutable'); END;

-- trigger: trg_treasury_no_line_update_after_post
CREATE TRIGGER trg_treasury_no_line_update_after_post
BEFORE UPDATE ON treasury_journal_lines
WHEN (SELECT status FROM treasury_journals WHERE id=OLD.journal_id) IN ('posted','voided','reversed')
BEGIN SELECT RAISE(ABORT,'posted_journal_is_immutable'); END;

-- trigger: trg_treasury_post_balanced
CREATE TRIGGER trg_treasury_post_balanced
BEFORE UPDATE OF status ON treasury_journals
WHEN NEW.status='posted' AND OLD.status<>'posted'
BEGIN
  SELECT CASE
    WHEN (SELECT COUNT(*) FROM treasury_journal_lines WHERE journal_id=NEW.id)<2
      THEN RAISE(ABORT,'journal_requires_two_lines')
    WHEN (SELECT COALESCE(SUM(CASE WHEN direction='debit' THEN amount_minor ELSE 0 END),0) FROM treasury_journal_lines WHERE journal_id=NEW.id)
       <> (SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount_minor ELSE 0 END),0) FROM treasury_journal_lines WHERE journal_id=NEW.id)
      THEN RAISE(ABORT,'journal_not_balanced')
  END;
END;

INSERT INTO schema_migrations(version,name) VALUES
(1,'foundation-core'),
(2,'auth-sessions-and-approvals'),
(3,'agent-runs-and-project-environments'),
(4,'trend-intelligence-and-settings'),
(5,'tenant_query_indexes'),
(6,'login_attempts_rate_limit_table'),
(7,'tenant_consistency_triggers'),
(8,'owner_membership_integrity'),
(9,'auth_membership_session_hardening'),
(10,'free_first_subscriptions_entitlements_branding'),
(11,'project_treasury_revenue_channels_double_entry_ledger'),
(12,'treasury_immutable_balanced_journals_payment_provider_catalog'),
(13,'ai_manager_conversation_registration_workspace_schema'),
(16,'tenant_bound_auth_sessions'),
(17,'tenant_scoped_manager_and_ai_budget_triggers'),
(18,'verified_user_text_chat_flag_seed'),
(19,'tenant_scoped_projects_tasks_runs_and_audit'),
(20,'durable_agent_runtime_control_plane');

PRAGMA foreign_keys=ON;
